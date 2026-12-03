/*
  Life Tree · wind sensor and buzzer

  Reads a wind sensor, streams the speed to the Life Tree app over USB serial,
  and plays the app's composed melodies on a piezo buzzer. When no melody has
  arrived for a few seconds, it composes on its own: the wind decides how often
  and how long it chimes through the tree's notes.

  Serial protocol (115200 baud, one line per message, see README.md):
    Board → app   W,<speed m/s>,<direction degrees or -1>      I,<info text>
    App → board   N,<frequency Hz>,<milliseconds>               L,<Hz>,<Hz>,...  (up to 8 notes)

  Board: Arduino Uno / Nano (5 V). Other boards: check ADC_VREF, ADC_MAX and pins.
*/
#include <EEPROM.h>

// ---------- 1. Choose your wind sensor ----------
#define SENSOR_POT 0                // knob simulates wind: classroom demo, no sensor needed
#define SENSOR_ANALOG_ANEMOMETER 1  // 0.4–2.0 V output, e.g. Adafruit 1733 (needs 7–24 V supply)
#define SENSOR_PULSE_ANEMOMETER 2   // reed/hall cup anemometer, e.g. SparkFun weather meter SEN-15901
#define SENSOR_MIC 3                // microphone module, e.g. MAX4466: wind noise, uncalibrated
#ifndef SENSOR
#define SENSOR SENSOR_POT           // ← change to your sensor
#endif

// ---------- 2. Pins and board ----------
const uint8_t WIND_PIN = A0;    // analog sensors and the potentiometer
const uint8_t PULSE_PIN = 2;    // pulse anemometer; must be an interrupt pin (Uno/Nano: 2 or 3)
const uint8_t BUZZER_PIN = 8;   // passive piezo buzzer
const uint8_t LED_PIN = LED_BUILTIN;
const float ADC_VREF = 5.0;
const float ADC_MAX = 1023.0;

// ---------- 3. Calibration ----------
const float POT_MAX_MS = 14.0;                       // knob fully turned = 14 m/s, the app's slider maximum
const float ANEMO_V_MIN = 0.4, ANEMO_V_MAX = 2.0;    // voltage at 0 m/s and at full scale
const float ANEMO_MS_MAX = 32.4;                     // full-scale wind speed
const float PULSE_MS_PER_HZ = 0.667;                 // SEN-15901: one closure per second = 2.4 km/h
const float MIC_MS_MAX = 14.0;                       // loudest wind noise maps to this; not a real speed
const float MIC_FULL_SCALE = 400.0;                  // peak-to-peak ADC counts treated as loudest

// ---------- Timing ----------
const unsigned long REPORT_MS = 100;     // 10 readings per second
const unsigned long APP_QUIET_MS = 3000; // after this long without an N command, chime on our own
const float BUZZER_MIN_HZ = 400;         // piezos are faint below this, so notes move up by octaves

const uint8_t MAX_NOTES = 8;
const uint8_t EEPROM_MAGIC = 0x4C;       // 'L': a stored note set follows
uint16_t notes[MAX_NOTES] = {523, 587, 659, 784, 880};  // C major pentatonic until the app sends the tree's notes
uint8_t noteCount = 5;
int8_t chimeIndex = 2;

float speed = 0;
unsigned long lastReport = 0, lastAppNote = 0, ledOffAt = 0;
char line[72];
uint8_t lineLength = 0;

#if SENSOR == SENSOR_PULSE_ANEMOMETER
volatile uint16_t pulses = 0;
volatile unsigned long lastPulseUs = 0;
uint16_t slots[10];  // pulses per 100 ms, the last second
uint8_t slot = 0;
void onPulse() {
  unsigned long now = micros();
  if (now - lastPulseUs > 5000) {  // ignore reed-switch bounce
    pulses++;
    lastPulseUs = now;
  }
}
#endif

#if SENSOR == SENSOR_MIC
float micFloor = 0;
uint16_t micPeakToPeak(unsigned long windowMs) {
  uint16_t lo = 1023, hi = 0;
  unsigned long start = millis();
  while (millis() - start < windowMs) {
    uint16_t v = analogRead(WIND_PIN);
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  return hi - lo;
}
#endif

const char *sensorName() {
  switch (SENSOR) {
    case SENSOR_ANALOG_ANEMOMETER: return "analog anemometer";
    case SENSOR_PULSE_ANEMOMETER: return "pulse anemometer";
    case SENSOR_MIC: return "microphone (uncalibrated)";
    default: return "potentiometer demo";
  }
}

// Instantaneous wind speed in m/s from the chosen sensor.
float readWind() {
#if SENSOR == SENSOR_ANALOG_ANEMOMETER
  float volts = analogRead(WIND_PIN) * ADC_VREF / ADC_MAX;
  return max(0.0, (volts - ANEMO_V_MIN) / (ANEMO_V_MAX - ANEMO_V_MIN) * ANEMO_MS_MAX);
#elif SENSOR == SENSOR_PULSE_ANEMOMETER
  noInterrupts();
  slots[slot] = pulses;
  pulses = 0;
  interrupts();
  slot = (slot + 1) % 10;
  uint16_t total = 0;
  for (uint8_t i = 0; i < 10; i++) total += slots[i];
  return total * PULSE_MS_PER_HZ;  // pulses in the last second = Hz
#elif SENSOR == SENSOR_MIC
  float level = (micPeakToPeak(30) - micFloor) / (MIC_FULL_SCALE - micFloor);
  return constrain(level, 0.0, 1.0) * MIC_MS_MAX;
#else
  return analogRead(WIND_PIN) / ADC_MAX * POT_MAX_MS;
#endif
}

void loadNotes() {
  if (EEPROM.read(0) != EEPROM_MAGIC) return;
  uint8_t count = EEPROM.read(1);
  if (count < 1 || count > MAX_NOTES) return;
  for (uint8_t i = 0; i < count; i++) EEPROM.get(2 + i * 2, notes[i]);
  noteCount = count;
}

void saveNotes() {
  EEPROM.update(0, EEPROM_MAGIC);  // update() only writes bytes that changed
  EEPROM.update(1, noteCount);
  for (uint8_t i = 0; i < noteCount; i++) EEPROM.put(2 + i * 2, notes[i]);
}

void play(float hz, unsigned long ms) {
  while (hz < BUZZER_MIN_HZ) hz *= 2;
  tone(BUZZER_PIN, (unsigned int)min(hz, 5000.0), ms);
  digitalWrite(LED_PIN, HIGH);
  ledOffAt = millis() + ms;
}

// N,<Hz>,<ms> plays a note from the app; L,<Hz>,... stores the tree's notes for standalone chimes.
void handleLine(char *text) {
  char *rest = text + 2;
  if (text[0] == 'N' && text[1] == ',') {
    long hz = strtol(rest, &rest, 10);
    long ms = (*rest == ',') ? strtol(rest + 1, NULL, 10) : 200;
    if (hz >= 31 && hz <= 8000 && ms > 0) {
      play(hz, constrain(ms, 10, 4000));
      lastAppNote = millis();
    }
  } else if (text[0] == 'L' && text[1] == ',') {
    uint8_t count = 0;
    rest = text + 1;
    while (*rest == ',' && count < MAX_NOTES) {
      long hz = strtol(rest + 1, &rest, 10);
      if (hz >= 31 && hz <= 8000) notes[count++] = hz;
    }
    if (count) {
      noteCount = count;
      chimeIndex = count / 2;
      saveNotes();
      Serial.print(F("I,stored "));
      Serial.print(count);
      Serial.println(F(" tree notes"));
    }
  }
}

void readCommands() {
  while (Serial.available()) {
    char c = Serial.read();
    if (c == '\n' || c == '\r') {
      if (lineLength) {
        line[lineLength] = 0;
        handleLine(line);
        lineLength = 0;
      }
    } else if (lineLength < sizeof(line) - 1) {
      line[lineLength++] = c;
    } else {
      lineLength = 0;  // overlong line: drop it
    }
  }
}

// Without the app, the wind plays the tree's notes: stronger wind chimes more often, in shorter
// notes, with a wandering melody that moves by small steps through the stored note set.
void chime() {
  float chance = constrain((speed - 1.0) / 8.0, 0.0, 0.8);
  if (random(1000) >= chance * 1000) return;
  chimeIndex = constrain(chimeIndex + (int8_t)random(-2, 3), 0, noteCount - 1);
  play(notes[chimeIndex], constrain(450 - speed * 20, 120, 450));
}

void setup() {
  Serial.begin(115200);
  pinMode(BUZZER_PIN, OUTPUT);
  pinMode(LED_PIN, OUTPUT);
  randomSeed(analogRead(A5));
  loadNotes();
#if SENSOR == SENSOR_PULSE_ANEMOMETER
  pinMode(PULSE_PIN, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(PULSE_PIN), onPulse, FALLING);
#elif SENSOR == SENSOR_MIC
  for (uint8_t i = 0; i < 20; i++) micFloor += micPeakToPeak(50) / 20.0;  // 1 s of quiet room
#endif
  Serial.print(F("I,life-tree-wind v1 · "));
  Serial.println(sensorName());
  lastAppNote = millis() - APP_QUIET_MS;
}

void loop() {
  readCommands();
  unsigned long now = millis();
  if (now - lastReport >= REPORT_MS) {
    lastReport = now;
    float raw = readWind();
#if SENSOR == SENSOR_PULSE_ANEMOMETER
    speed = raw;  // already averaged over one second
#else
    speed = speed * 0.7 + raw * 0.3;
#endif
    Serial.print(F("W,"));
    Serial.print(speed, 2);
    Serial.println(F(",-1"));
    if (now - lastAppNote > APP_QUIET_MS) chime();
  }
  if (ledOffAt && (long)(now - ledOffAt) >= 0) {
    digitalWrite(LED_PIN, LOW);
    ledOffAt = 0;
  }
}

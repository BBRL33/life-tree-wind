# Life Tree wind sensor and buzzer

An Arduino sketch that turns real wind into the Life Tree's music:

- It reads a wind sensor and streams the speed to the app ten times a second. Live wind then replaces the app's speed and gust sliders.
- It plays the app's composed melodies on a piezo buzzer, one note at a time, choosing the loudest voice.
- Without the app, it chimes on its own. The wind sets how often and how briefly notes sound, and they wander through the tree's notes. The app sends those notes over and the board keeps them in EEPROM, so they survive unplugging. Before the first connection it uses C major pentatonic.

The sketch compiles for the Arduino Uno and Nano. Physical wiring and sensor calibration have not been tested.

## Parts

| Part | Notes |
| --- | --- |
| Arduino Uno or Nano | With a USB cable. |
| Passive piezo buzzer | Must be *passive*. An active buzzer only beeps at one fixed pitch. |
| 100 Ω resistor | Optional; in series with the buzzer to soften it. |
| One wind input, below | Start with the potentiometer if you have no sensor yet. |

## 1. Choose the wind input

Set the `#define SENSOR` line near the top of [life_tree_wind.ino](life_tree_wind/life_tree_wind.ino).

| `SENSOR` | Hardware | Wiring | Accuracy |
| --- | --- | --- | --- |
| `SENSOR_POT` (default) | 10 kΩ potentiometer | Outer legs to 5V and GND, middle leg to **A0** | A knob for demos: 0–14 m/s |
| `SENSOR_ANALOG_ANEMOMETER` | Anemometer with 0.4–2.0 V output, such as Adafruit 1733 | Power from its own 7–24 V supply, ground to Arduino **GND**, signal to **A0**. Check the datasheet for wire colours. | Uses the maker's 0–32.4 m/s scale |
| `SENSOR_PULSE_ANEMOMETER` | Reed-switch cup anemometer, such as the one in the SparkFun weather meter | Its two switch wires to **D2** and **GND** (internal pull-up) | 0.667 m/s per pulse per second; change `PULSE_MS_PER_HZ` for other models |
| `SENSOR_MIC` | Microphone module, such as MAX4466 | VCC to 5V, GND to GND, OUT to **A0** | Uncalibrated: it measures wind *noise*, not speed. Keep it quiet for the first second after reset. |

Buzzer: **+** to **D8** (through the 100 Ω resistor if used), **−** to **GND**.

The sketch reports no wind direction (`-1`), so the app keeps using its direction slider. The protocol accepts a direction if you add a wind vane later.

## 2. Upload

**Arduino IDE:** open `life_tree_wind/life_tree_wind.ino`, set `SENSOR`, choose your board and port under *Tools*, then click **Upload**.

**arduino-cli:**

```sh
arduino-cli core install arduino:avr
arduino-cli compile --fqbn arduino:avr:uno arduino/life_tree_wind
arduino-cli upload  --fqbn arduino:avr:uno -p /dev/cu.usbmodemXXXX arduino/life_tree_wind
```

To change the sensor without editing the file, add `--build-property "build.extra_flags=-DSENSOR=2"` to the compile command. Values: 0 pot, 1 analog anemometer, 2 pulse anemometer, 3 microphone.

## 3. Check it with the Serial Monitor

Open the Serial Monitor at **115200 baud** with *Newline* line endings. You should see:

```
I,life-tree-wind v1 · potentiometer demo
W,4.82,-1
W,4.97,-1
```

Turn the knob or blow on the sensor and watch the speed change. Type `N,440,500` to beep A4 for half a second.

**Close the Serial Monitor before connecting the app.** Only one program can open the port at a time.

## 4. Connect to the app

1. Run the app locally (see the main README) and open `http://localhost:8000` in **desktop Chrome or Edge**. Web Serial is not available in Safari or Firefox.
2. Go to **Listen** and click **Listen**.
3. Under *Arduino wind sensor*, click **Connect wind sensor** and choose the board's port.

The status line shows live readings, and the canvas footer says `· sensor`. Phrases play only when wind reaches their leaf. If readings stop for 2.5 seconds, the app goes back to its sliders.

Turn off *Send melodies to the Arduino buzzer* to let the board chime on its own while it stays connected. It starts 3 seconds after the last note from the app.

To use it without a computer, power the board from a USB power bank. It reads the wind and chimes the last tree notes it was sent.

## Serial protocol

Plain text, one message per line, 115200 baud.

| Direction | Message | Meaning |
| --- | --- | --- |
| Board → app | `W,<m/s>,<degrees or -1>` | Wind reading, every 100 ms |
| Board → app | `I,<text>` | Information, shown in the app's status line |
| App → board | `N,<Hz>,<ms>` | Play one note (raised by octaves to at least 400 Hz, where piezos are audible) |
| App → board | `L,<Hz>,<Hz>,…` | Up to 8 tree notes for standalone chimes; stored in EEPROM |

The app's side is in [dist/music.js](../dist/music.js) (`parseLine`, `noteCommand`, `leafCommand`), and is checked by `tests/music.cjs`.

## Ideas to try

- Put the microphone inside a printed Voice leaf and compare what it hears with the app's estimated pitch.
- Add a wind vane, such as the SparkFun weather meter's resistor-network vane, and send its angle as the third `W` field.
- Swap the piezo for a small amplifier and speaker, or send MIDI to a synth.

// Runs the generated sketch (sketch.cpp, copied here by the test) through a stretch of bench time read from standard input:
//   w <m/s>   hold this wind (the anemometer's switch closes 1 / 0.667 times a second for each m/s)
//   v <raw>   what the vane's pin reads
//   s <text>  a line from the app over the serial port
//   t <ms>    run for this long, one loop a millisecond
#include <iostream>
#include "Arduino.h"
#include "ESP32Servo.h"
uint32_t bench_ms = 0; int bench_adc = 0; std::deque<char> bench_rx; SerialPort Serial;
#include "sketch.cpp"
int main() {
  setup(); std::string cmd; double rate = 0, phase = 0;
  while (std::cin >> cmd) {
    if (cmd == "w") { double v; std::cin >> v; rate = (v > 0 ? v : 0) / 0.667; }
    else if (cmd == "v") std::cin >> bench_adc;
    else if (cmd == "s") { std::string rest; std::getline(std::cin, rest); size_t a = rest.find_first_not_of(' '); for (char c : a == std::string::npos ? std::string() : rest.substr(a)) bench_rx.push_back(c); bench_rx.push_back('\n'); }
    else if (cmd == "t") { uint32_t ms; std::cin >> ms; for (uint32_t k = 0; k < ms; k++) { bench_ms++; phase += rate / 1000; while (phase >= 1) { phase -= 1; onPulse(); } loop(); } }
  }
  return 0;
}

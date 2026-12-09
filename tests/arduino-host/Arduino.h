// A bench for the Life Tree sketch on this computer: just enough of the Arduino world for the generated sketch to compile and run unchanged.
// Time is the bench's own clock; the anemometer, the vane and the serial port are fed by main.cpp, and everything the sketch does is printed.
#pragma once
#include <cstdint>
#include <cstdio>
#include <cstdarg>
#include <cmath>
#include <string>
#include <deque>
#define IRAM_ATTR
#define INPUT_PULLUP 2
#define FALLING 2
enum { D2 = 2, D3, D4, D5, D6, D7, D8, D9, D10, A0 = 17 };
extern uint32_t bench_ms; extern int bench_adc; extern std::deque<char> bench_rx;
inline uint32_t millis() { return bench_ms; }
inline uint32_t micros() { return bench_ms * 1000u; }
inline void pinMode(int, int) {} inline void analogReadResolution(int) {} inline int analogRead(int) { return bench_adc; }
inline int digitalPinToInterrupt(int pin) { return pin; } inline void attachInterrupt(int, void (*)(), int) {} inline void noInterrupts() {} inline void interrupts() {}
struct String {
  std::string s; String() {} String(const char *c) : s(c) {}
  void trim() { size_t a = s.find_first_not_of(" \t\r\n"), b = s.find_last_not_of(" \t\r\n"); s = a == std::string::npos ? "" : s.substr(a, b - a + 1); }
  bool startsWith(const char *p) const { return s.rfind(p, 0) == 0; }
  String substring(size_t from) const { String out; out.s = from < s.size() ? s.substr(from) : ""; return out; }
  long toInt() const { return std::atol(s.c_str()); }
  size_t length() const { return s.size(); }
  String &operator+=(char c) { s += c; return *this; }
  String &operator=(const char *c) { s = c; return *this; }
  bool operator==(const char *c) const { return s == c; }
};
struct SerialPort {
  void begin(long) {}
  int available() { return (int)bench_rx.size(); }
  char read() { char c = bench_rx.front(); bench_rx.pop_front(); return c; }
  void printf(const char *fmt, ...) { va_list a; va_start(a, fmt); std::printf("S %u ", bench_ms); std::vprintf(fmt, a); va_end(a); }
};
extern SerialPort Serial;

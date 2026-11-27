#include <fbjni/fbjni.h>
#include <jni.h>

#include "h3highlightsOnLoad.hpp"

JNIEXPORT jint JNICALL JNI_OnLoad(JavaVM* vm, void*) {
  return facebook::jni::initialize(vm, [] { margelo::nitro::h3highlights::registerAllNatives(); });
}

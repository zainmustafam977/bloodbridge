# BloodBridge app-level R8/ProGuard keep rules (RC-014, 2027-01-01).
#
# Scope discipline: library rules are NOT duplicated here. They ship as
# consumer rules inside each library AAR and R8 applies them
# automatically:
#   - react-native: ReactAndroid/proguard-rules.pro
#     (consumerProguardFiles in ReactAndroid/build.gradle.kts) covers
#     @DoNotStrip, NativeModule/JavaScriptModule, @ReactProp, JNI
#     native methods, Hermes (com.facebook.jni.**) and Yoga.
#   - react-native-screens: android/consumer-rules.pro keeps its
#     Fragment class names for saved-state restore.
#   - react-native-svg: android/proguard-rules.pro keeps
#     com.horcrux.svg.**.
# This file therefore only covers what is specific to this app module.
# Release minification is ON (enableProguardInReleaseBuilds = true in
# android/app/build.gradle) but a minified release build has NOT been
# smoke-tested yet: no Android SDK in the JS build environment, and
# release is still debug-signed (never distribute — see the signing
# gate comment in android/app/build.gradle). First release build must
# be installed and exercised (launch, navigation, AsyncStorage
# persistence, SVG badges) before any distribution decision.

# App entry points named in AndroidManifest.xml. R8 keeps manifest
# components by default; stating it explicitly protects against a
# future manifest refactor silently dropping the keep.
-keep class com.bloodbridge.MainActivity { *; }
-keep class com.bloodbridge.MainApplication { *; }

# Autolinking-generated package list. MainApplication constructs
# PackageList reflectively through the generated class; keep the
# generated class and its constructor unobfuscated so package
# registration cannot break under minification.
-keep class com.facebook.react.PackageList { *; }

# Kotlin metadata: reflection-adjacent libraries (and R8 itself for
# Kotlin null-check intrinsics) read @Metadata; stripping it can
# change runtime behaviour. Keep the annotation, allow obfuscation
# of everything else.
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod
-keep class kotlin.Metadata { *; }
-dontwarn kotlin.**
-dontwarn kotlinx.**

# AsyncStorage (no consumer rules shipped in its AAR at the pinned
# version): its native module is reached through React Native's
# NativeModule keep above, but keep the module class itself explicit
# so a future RN consumer-rule change cannot silently strip it.
-keep class org.asyncstorage.** { *; }

# Crash-report readability: keep source file names and line numbers so
# a stack trace from a minified build can be de-obfuscated with the
# mapping file R8 emits. (No crash reporter is integrated today; this
# only preserves the option and costs a few KB.)
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

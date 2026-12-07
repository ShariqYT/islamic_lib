const fs = require("fs");
const path = require("path");

const root = process.cwd();
const driveRoot = path.parse(root).root.split(path.sep).join("/");
const shortStageBase = `${driveRoot}il-cxx`;
const shortBuildBase = `${driveRoot}il-b`;

// 1. Ensure factory-exact modulesV2.cmake (67 bytes) so expo-modules-core uses prebuilt .so binaries
const mv2 = path.join(root, "node_modules/expo-modules-core/android/cmake/modulesV2.cmake");
const factoryMv2 = "add_subdirectory(${EXPO_MODULES_V2_CPP_DIR} expo-modules-v2-build)\n";
if (fs.existsSync(mv2) && fs.readFileSync(mv2, "utf8") !== factoryMv2) {
  fs.writeFileSync(mv2, factoryMv2);
}

// 2. Configure expo-modules-core/android/build.gradle with short v2-cpp/prebuilt dirs + strip CONFIGURE_DEPENDS
const emBg = path.join(root, "node_modules/expo-modules-core/android/build.gradle");
if (fs.existsSync(emBg)) {
  let s = fs.readFileSync(emBg, "utf8");
  // Remove any top-of-file layout.buildDirectory line if present
  s = s
    .split(/\r?\n/)
    .filter((line) => !line.includes("il-b/em-core"))
    .join("\n");
  s = s.replace(
    /def expoModulesV2CppDir = [^\r\n]+/,
    `def expoModulesV2CppDir = new File('${shortStageBase}/em-v2-cpp')`
  );
  s = s.replace(
    /def decompressedNativeLibsDir = [^\r\n]+/,
    `def decompressedNativeLibsDir = new File('${shortStageBase}/em-prebuilt')`
  );
  s = s.replace(
    /def unpackExpoModulesV2Cpp = tasks\.register\("unpackExpoModulesV2Cpp", Sync\) \{[\s\S]*?\n\}/,
    `def unpackExpoModulesV2Cpp = tasks.register("unpackExpoModulesV2Cpp", Sync) {
  it.outputs.cacheIf { false }
  it.outputs.upToDateWhen { false }
  it.from(project.provider { zipTree(configurations.expoModulesV2Cpp.singleFile) })
  it.into(expoModulesV2CppDir)
  it.doLast {
    def cmakeFile = new File(expoModulesV2CppDir, "CMakeLists.txt")
    if (cmakeFile.exists()) {
      cmakeFile.text = cmakeFile.text.replace("CONFIGURE_DEPENDS", "")
    }
  }
}`
  );
  fs.writeFileSync(emBg, s);
}

// 2b. Ensure react-native-screens/android/build.gradle has no line before buildscript {}
const rnsBg = path.join(root, "node_modules/react-native-screens/android/build.gradle");
if (fs.existsSync(rnsBg)) {
  let s = fs.readFileSync(rnsBg, "utf8");
  if (s.includes("il-b/rn-screens")) {
    s = s
      .split(/\r?\n/)
      .filter((line) => !line.includes("il-b/rn-screens"))
      .join("\n");
    fs.writeFileSync(rnsBg, s);
  }
}

// 3. Walk node_modules (except expo-modules-core C++ source roots) to strip CONFIGURE_DEPENDS
//    and remove any old .cxx directories inside node_modules
function cleanNodeModulesCmake(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === ".cxx") {
        fs.rmSync(full, { recursive: true, force: true });
        continue;
      }
      cleanNodeModulesCmake(full);
    } else if (entry.name === "CMakeLists.txt" || entry.name.endsWith(".cmake")) {
      if (full.includes(path.join("expo-modules-core", "android"))) continue;
      let s = fs.readFileSync(full, "utf8");
      let changed = false;
      if (s.includes("CONFIGURE_DEPENDS")) {
        s = s.replace(/CONFIGURE_DEPENDS/g, "");
        changed = true;
      }
      if (
        (full.endsWith("ReactNative-application.cmake") ||
          full.includes("react-native-safe-area-context") ||
          full.includes("react-native-screens")) &&
        !s.includes("CMAKE_OBJECT_PATH_MAX")
      ) {
        s = "set(CMAKE_OBJECT_PATH_MAX 170)\n" + s;
        changed = true;
      }
      if (changed) {
        fs.writeFileSync(full, s);
      }
    }
  }
}
cleanNodeModulesCmake(path.join(root, "node_modules"));

// 4. Configure root android/build.gradle so ALL subprojects (:app, :expo-modules-core,
//    :react-native-screens, :react-native-worklets, :react-native-reanimated, etc.)
//    place their CMake .cxx staging directory in D:/il-cxx/<shortName>
//    and expo-modules-core / react-native-screens place their buildDir in D:/il-b/<shortName>
const rootBg = path.join(root, "android/build.gradle");
if (fs.existsSync(rootBg)) {
  let s = fs.readFileSync(rootBg, "utf8");
  const marker = "// [IslamicLibShortCmakeStaging]";
  if (s.includes(marker)) {
    s = s.slice(0, s.indexOf(marker)).trimEnd() + "\n";
  }
  s += `
${marker}
subprojects { subproject ->
  def shortName = subproject.name.replace("react-native-", "rn-").replace("expo-modules-", "em-")
  if (subproject.name == "expo-modules-core" || subproject.name == "react-native-screens") {
    subproject.layout.buildDirectory.set(file('${shortBuildBase}/' + shortName))
  }
  def configureShortStaging = {
    def androidExt = subproject.extensions.findByName("android")
    if (androidExt != null) {
      androidExt.externalNativeBuild.cmake.buildStagingDirectory = file('${shortStageBase}/' + shortName)
    }
  }
  subproject.plugins.withId("com.android.application") { configureShortStaging() }
  subproject.plugins.withId("com.android.library") { configureShortStaging() }
}
`;
  fs.writeFileSync(rootBg, s);
}

// 5. Repair android/app/build.gradle so it also has a clean buildStagingDirectory
const appBg = path.join(root, "android/app/build.gradle");
if (fs.existsSync(appBg)) {
  let s = fs.readFileSync(appBg, "utf8");
  s = s
    .split(/\r?\n/)
    .filter((line) => !line.includes("buildStagingDirectory") && !line.includes("il-cxx") && !line.includes("X:/.c"))
    .join("\n");
  s = s.replace(/android\s*\{\s*(\}\s*\}\s*)+/g, "android {\n");
  s = s.replace(
    /android\s*\{/,
    `android {\n    externalNativeBuild { cmake { buildStagingDirectory = file('${shortStageBase}/app') } }`
  );
  fs.writeFileSync(appBg, s);
}

// 6. Ensure android/gradle.properties sets expo.android.cmakeObjectPathMax=170
const gradleProps = path.join(root, "android/gradle.properties");
if (fs.existsSync(gradleProps)) {
  let s = fs.readFileSync(gradleProps, "utf8");
  if (!s.includes("expo.android.cmakeObjectPathMax=")) {
    s = s.trimEnd() + "\nexpo.android.cmakeObjectPathMax=170\n";
    fs.writeFileSync(gradleProps, s);
  }
}

// 7. Clean stale CMake staging dirs
for (const p of [
  shortStageBase,
  shortBuildBase,
  path.join(root, "android/app/.cxx"),
  path.join(root, "node_modules/expo-modules-core/android/build"),
  path.join(root, "node_modules/react-native-screens/android/build"),
]) {
  if (fs.existsSync(p)) {
    fs.rmSync(p, { recursive: true, force: true });
  }
}

console.log(`    Configured short CMake staging at ${shortStageBase}/<module> & ${shortBuildBase}/<module> + cmakeObjectPathMax=170`);

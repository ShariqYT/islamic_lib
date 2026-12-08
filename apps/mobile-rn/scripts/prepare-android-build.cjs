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
  const expoStage = `buildStagingDirectory = file('${shortStageBase}/em-core')`;
  if (/buildStagingDirectory\s*=\s*file\(['"][^'"]*['"]\)/.test(s)) {
    s = s.replace(/buildStagingDirectory\s*=\s*file\(['"][^'"]*['"]\)/, expoStage);
  } else {
    s = s.replace('path "CMakeLists.txt"', `path "CMakeLists.txt"\n      ${expoStage}`);
  }
  fs.writeFileSync(emBg, s);
}

// 2b. Configure react-native-screens with short CMake staging.
const rnsBg = path.join(root, "node_modules/react-native-screens/android/build.gradle");
if (fs.existsSync(rnsBg)) {
  let s = fs.readFileSync(rnsBg, "utf8");
  if (s.includes("il-b/rn-screens")) {
    s = s
      .split(/\r?\n/)
      .filter((line) => !line.includes("il-b/rn-screens"))
      .join("\n");
  }
  const screensStage = `buildStagingDirectory = file('${shortStageBase}/rn-screens')`;
  if (/buildStagingDirectory\s*=\s*file\(['"][^'"]*['"]\)/.test(s)) {
    s = s.replace(/buildStagingDirectory\s*=\s*file\(['"][^'"]*['"]\)/, screensStage);
  } else {
    s = s.replace('path "CMakeLists.txt"', `path "CMakeLists.txt"\n            ${screensStage}`);
  }
  fs.writeFileSync(rnsBg, s);
}

// Set CMake staging in native modules' own Android DSL blocks, before AGP reads it.
function setKotlinCmakeStage(relativePath, stageName) {
  const filePath = path.join(root, relativePath);
  if (!fs.existsSync(filePath)) return;
  const before = fs.readFileSync(filePath, "utf8");
  const lines = before.split(/\r?\n/);
  const stageLine = `buildStagingDirectory = file("${shortStageBase}/${stageName}")`;
  const stageIndex = lines.findIndex((line) => /\bbuildStagingDirectory\b/.test(line));
  if (stageIndex >= 0) {
    lines[stageIndex] = `${lines[stageIndex].match(/^\s*/)[0]}${stageLine}`;
  } else {
    const pathIndex = lines.findIndex((line) => /^\s*path\b/.test(line) && line.includes("CMakeLists.txt"));
    if (pathIndex < 0) return;
    const indent = lines[pathIndex].match(/^\s*/)[0];
    lines.splice(pathIndex + 1, 0, `${indent}${stageLine}`);
  }
  const after = lines.join("\n");
  if (after !== before) fs.writeFileSync(filePath, after);
}

function setGroovyCmakeStage(relativePath, stageName) {
  const filePath = path.join(root, relativePath);
  if (!fs.existsSync(filePath)) return;
  const before = fs.readFileSync(filePath, "utf8");
  const lines = before.split(/\r?\n/);
  const stageLine = `buildStagingDirectory = file('${shortStageBase}/${stageName}')`;
  const stageIndex = lines.findIndex((line) => /\bbuildStagingDirectory\b/.test(line));
  if (stageIndex >= 0) {
    lines[stageIndex] = `${lines[stageIndex].match(/^\s*/)[0]}${stageLine}`;
  } else {
    const pathIndex = lines.findIndex((line) => /^\s*path\b/.test(line) && line.includes("CMakeLists.txt"));
    if (pathIndex < 0) return;
    const indent = lines[pathIndex].match(/^\s*/)[0];
    lines.splice(pathIndex + 1, 0, `${indent}${stageLine}`);
  }
  const after = lines.join("\n");
  if (after !== before) fs.writeFileSync(filePath, after);
}

for (const [relativePath, stageName] of [
  ["node_modules/react-native-worklets/android/build.gradle.kts", "rn-worklets"],
  ["node_modules/react-native-reanimated/android/build.gradle.kts", "rn-reanimated"],
  ["node_modules/react-native/ReactAndroid/build.gradle.kts", "react-android"],
  ["node_modules/react-native/ReactAndroid/hermes-engine/build.gradle.kts", "hermes-engine"],
]) {
  setKotlinCmakeStage(relativePath, stageName);
}
setGroovyCmakeStage(
  "node_modules/react-native-gesture-handler/android/build.gradle",
  "rn-gesture-handler"
);

// Keep generated JNI CMake files free of CONFIGURE_DEPENDS after codegen.
const codegenCmakeTemplate = path.join(
  root,
  "node_modules/@react-native/codegen/lib/generators/modules/GenerateModuleJniH.js"
);
if (fs.existsSync(codegenCmakeTemplate)) {
  const before = fs.readFileSync(codegenCmakeTemplate, "utf8");
  const after = before.replace(/CONFIGURE_DEPENDS/g, "");
  if (after !== before) fs.writeFileSync(codegenCmakeTemplate, after);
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

// 4. Shorten Expo Core's build directory. React Native Screens' CMake files
//    resolve generated headers under android/build, so keep that directory in place.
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
  if (subproject.name == "expo-modules-core") {
    subproject.layout.buildDirectory.set(file('${shortBuildBase}/' + shortName))
  }
}
`;
  fs.writeFileSync(rootBg, s);
}

// 5. Repair android/app/build.gradle so it also has a clean buildStagingDirectory and synced versionName/versionCode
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
  const appJsonPath = path.join(root, "app.json");
  if (fs.existsSync(appJsonPath)) {
    try {
      const appJson = JSON.parse(fs.readFileSync(appJsonPath, "utf8"));
      const ver = appJson?.expo?.version;
      const code = appJson?.expo?.android?.versionCode;
      if (ver) {
        s = s.replace(/versionName\s+["'][^"']+["']/, `versionName "${ver}"`);
      }
      if (code) {
        s = s.replace(/versionCode\s+\d+/, `versionCode ${code}`);
      }
    } catch {
      // Ignore JSON errors
    }
  }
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

// 6b. Windows MAX_PATH: ninja refuses object paths longer than 260 characters.
//     New Architecture codegen names are long (e.g.
//     rnreanimated_autolinked_build/CMakeFiles/react_codegen_rnreanimated.dir/
//     D_/.../ComponentDescriptors.cpp.o), so a checkout under a deep folder fails
//     with "Filename longer than 260 characters" even though CMake warns and
//     carries on. Two conditions must both hold, per Expo's own troubleshooting
//     page: Windows long paths enabled, and ninja >= 1.12 (the SDK's CMake 3.22.1
//     ships 1.10.2, which has no long-path support at all).
//
//     Relocation cannot fix this: at the theoretical floor (both the build dir and
//     the sources at a drive root) the path is still 263 characters.
function findLongPathCMake(sdkDir) {
  const cmakeRoot = sdkDir ? path.join(sdkDir, "cmake") : null;
  if (!cmakeRoot || !fs.existsSync(cmakeRoot)) return null;
  const wanted = process.env.CMAKE_VERSION?.trim();
  const candidates = fs
    .readdirSync(cmakeRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && (!wanted || entry.name === wanted))
    .map((entry) => entry.name)
    .sort((a, b) => {
      const [amaj, amin] = a.split(".").map(Number);
      const [bmaj, bmin] = b.split(".").map(Number);
      return amaj - bmaj || amin - bmin;
    });
  let best = null;
  for (const version of candidates) {
    const ninja = path.join(cmakeRoot, version, "bin", "ninja.exe");
    if (!fs.existsSync(ninja)) continue;
    try {
      const out = require("child_process").execFileSync(ninja, ["--version"], {
        encoding: "utf8",
        timeout: 10_000,
      });
      const [major, minor] = out.trim().split(".").map(Number);
      if (major > 1 || (major === 1 && minor >= 12)) {
        best = { version, ninja: out.trim() };
      }
    } catch {
      // A broken ninja binary is not a reason to fail the build here.
    }
  }
  return best;
}

// CMake 4 removed compatibility with `cmake_minimum_required` below 3.5: it hard
// errors where 3.x only warned. The tree is clean today (lowest declaration is
// 3.9.0), but a future dependency could regress it, and the failure would be a
// confusing configure error rather than a named file.
function warnAboutCmake4Incompatibility(cmakeVersion) {
  if (Number(cmakeVersion.split(".")[0]) < 4) return;
  const offenders = [];
  const walk = (dir, depth) => {
    if (depth > 12 || !fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full, depth + 1);
      } else if (entry.name === "CMakeLists.txt") {
        const declared = fs
          .readFileSync(full, "utf8")
          .match(/cmake_minimum_required\s*\(\s*VERSION\s+([0-9]+)\.([0-9]+)/i);
        if (declared && Number(declared[1]) === 3 && Number(declared[2]) < 5) {
          offenders.push(`${path.relative(root, full)} asks for ${declared[1]}.${declared[2]}`);
        }
      }
    }
  };
  walk(path.join(root, "node_modules"), 0);
  if (offenders.length) {
    console.log(
      `    [WARN] CMake ${cmakeVersion} rejects cmake_minimum_required below 3.5:\n` +
        offenders
          .slice(0, 5)
          .map((line) => `             ${line}`)
          .join("\n") +
        "\n           Install CMake 3.31.6 instead, or bump those declarations."
    );
  }
}

function longPathsEnabled() {
  try {
    const out = require("child_process").execFileSync(
      "reg",
      ["query", "HKLM\\SYSTEM\\CurrentControlSet\\Control\\FileSystem", "/v", "LongPathsEnabled"],
      { encoding: "utf8", timeout: 10_000 }
    );
    return /LongPathsEnabled\s+REG_DWORD\s+0x1/i.test(out);
  } catch {
    return false;
  }
}

if (process.platform === "win32") {
  const sdkDir = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || "";
  const compatible = findLongPathCMake(sdkDir);
  if (!longPathsEnabled()) {
    console.log(
      "    [WARN] Windows long paths are OFF. If ninja reports \"Filename longer than 260\n" +
        "           characters\", run in an admin PowerShell then reboot:\n" +
        "           New-ItemProperty -Path \"HKLM:\\SYSTEM\\CurrentControlSet\\Control\\FileSystem\"\n" +
        "             -Name LongPathsEnabled -Value 1 -PropertyType DWORD -Force"
    );
  }
  if (compatible) {
    // Project-scoped (android/gradle.properties is regenerated by prebuild, and
    // this script runs after it), so the user's other projects are untouched.
    const propsPath = path.join(root, "android/gradle.properties");
    if (fs.existsSync(propsPath)) {
      const kept = fs
        .readFileSync(propsPath, "utf8")
        .split(/\r?\n/)
        .filter((line) => !/^\s*android\.cmakeVersion\s*=/.test(line))
        .join("\n")
        .trimEnd();
      fs.writeFileSync(propsPath, `${kept}\nandroid.cmakeVersion=${compatible.version}\n`);
    }
    console.log(
      `    Using CMake ${compatible.version} (ninja ${compatible.ninja}) for long-path support`
    );
    warnAboutCmake4Incompatibility(compatible.version);
  } else {
    console.log(
      "    [WARN] No SDK CMake with ninja >= 1.12 found, so object paths over 260\n" +
        "           characters will fail. Install it once:\n" +
        "           Android Studio > SDK Manager > SDK Tools > Show Package Details\n" +
        "           > CMake 3.31.6, then re-run this script."
    );
  }
}

// 7. Only wipe shortStageBase/shortBuildBase when CLEAN_CMAKE=1 is requested so incremental builds stay fast
if (process.env.CLEAN_CMAKE === "1") {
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
}

console.log(`    Configured short CMake staging at ${shortStageBase}/<module> & ${shortBuildBase}/<module> + cmakeObjectPathMax=170`);

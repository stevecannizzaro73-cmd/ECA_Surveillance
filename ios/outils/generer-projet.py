#!/usr/bin/env python3
"""Régénère ios/ECASurveillance.xcodeproj à partir des fichiers présents (utile sans Mac).

À relancer après avoir ajouté ou supprimé un fichier. La version vient de ios/VERSION.
Refuse de continuer si la version n'a pas son entrée dans CHANGELOG.md et dans Historique.swift.
Usage : python3 ios/outils/generer-projet.py
"""
import hashlib
import pathlib
import re

IOS = pathlib.Path(__file__).resolve().parent.parent
VERSION = (IOS / "VERSION").read_text().strip()
APP, TESTS = "ECASurveillance", "ECASurveillanceTests"
BUNDLE = "ch.cannizzaro.ecasurveillance.test"
TYPES = {".swift": "sourcecode.swift", ".wav": "audio.wav", ".ttf": "file", ".xcassets": "folder.assetcatalog", ".plist": "text.plist.xml", ".txt": "text"}

latest = re.search(r'VersionNote\(version: "([^"]+)"', (IOS / APP / "Core/Historique.swift").read_text()).group(1)
if latest != VERSION or f"## ECA Surveillance iPhone V{VERSION} " not in (IOS.parent / "CHANGELOG.md").read_text():
    raise SystemExit(f"Version {VERSION} : compléter Historique.swift et CHANGELOG.md avant de générer le projet.")


def uid(key):
    return hashlib.sha1(key.encode()).hexdigest()[:24].upper()


def q(s):
    return '"' + str(s).replace('"', '\\"') + '"'


objects = []


def obj(key, isa, **fields):
    body = " ".join(f"{k} = {v};" for k, v in fields.items())
    objects.append((isa, f"\t\t{uid(key)} = {{isa = {isa}; {body}}};"))
    return uid(key)


def ids(items):
    return "(" + " ".join(f"{i}," for i in items) + ")"


def tree(folder, sources, resources):
    """Groupes Xcode calqués sur les dossiers."""
    children = []
    for p in sorted(folder.iterdir()):
        rel = str(p.relative_to(IOS))
        if p.name.startswith("."):
            continue
        if p.is_dir() and p.suffix != ".xcassets":
            children.append(tree(p, sources, resources))
            continue
        ref = obj("ref:" + rel, "PBXFileReference", lastKnownFileType=q(TYPES[p.suffix]), path=q(p.name), sourceTree=q("<group>"))
        children.append(ref)
        if p.suffix == ".plist":
            continue
        build = obj("build:" + rel, "PBXBuildFile", fileRef=ref)
        (sources if p.suffix == ".swift" else resources).append(build)
    rel = str(folder.relative_to(IOS))
    return obj("group:" + rel, "PBXGroup", children=ids(children), path=q(folder.name), sourceTree=q("<group>"))


def configs(key, debug, release):
    refs = []
    for name, settings in (("Debug", debug), ("Release", release)):
        text = "{" + " ".join(f"{k} = {q(v)};" for k, v in sorted(settings.items())) + "}"
        refs.append(obj(f"config:{key}:{name}", "XCBuildConfiguration", buildSettings=text, name=name))
    return obj("configs:" + key, "XCConfigurationList", buildConfigurations=ids(refs), defaultConfigurationIsVisible=0, defaultConfigurationName="Release")


app_src, app_res, test_src = [], [], []
groups = [tree(IOS / APP, app_src, app_res), tree(IOS / "Tests", test_src, [])]
app_ref = obj("product:app", "PBXFileReference", explicitFileType="wrapper.application", includeInIndex=0, path=q(APP + ".app"), sourceTree="BUILT_PRODUCTS_DIR")
test_ref = obj("product:tests", "PBXFileReference", explicitFileType="wrapper.cfbundle", includeInIndex=0, path=q(TESTS + ".xctest"), sourceTree="BUILT_PRODUCTS_DIR")
products = obj("group:products", "PBXGroup", children=ids([app_ref, test_ref]), name="Products", sourceTree=q("<group>"))
main = obj("group:main", "PBXGroup", children=ids(groups + [products]), sourceTree=q("<group>"))


def phases(key, sources, resources):
    common = dict(buildActionMask=2147483647, runOnlyForDeploymentPostprocessing=0)
    return ids([
        obj(f"phase:{key}:src", "PBXSourcesBuildPhase", files=ids(sources), **common),
        obj(f"phase:{key}:fw", "PBXFrameworksBuildPhase", files="()", **common),
        obj(f"phase:{key}:res", "PBXResourcesBuildPhase", files=ids(resources), **common),
    ])


base = {
    "SDKROOT": "iphoneos", "IPHONEOS_DEPLOYMENT_TARGET": "16.0", "TARGETED_DEVICE_FAMILY": "1,2", "SWIFT_VERSION": "5.0",
    "MARKETING_VERSION": VERSION, "CURRENT_PROJECT_VERSION": VERSION, "CODE_SIGN_STYLE": "Automatic",
    "ALWAYS_SEARCH_USER_PATHS": "NO", "CLANG_ENABLE_MODULES": "YES", "ENABLE_USER_SCRIPT_SANDBOXING": "YES",
}
project_configs = configs(
    "project",
    {**base, "ONLY_ACTIVE_ARCH": "YES", "ENABLE_TESTABILITY": "YES", "SWIFT_OPTIMIZATION_LEVEL": "-Onone", "SWIFT_ACTIVE_COMPILATION_CONDITIONS": "DEBUG", "DEBUG_INFORMATION_FORMAT": "dwarf"},
    {**base, "SWIFT_COMPILATION_MODE": "wholemodule", "VALIDATE_PRODUCT": "YES", "DEBUG_INFORMATION_FORMAT": "dwarf-with-dsym"},
)
app_settings = {
    "INFOPLIST_FILE": APP + "/Info.plist", "PRODUCT_BUNDLE_IDENTIFIER": BUNDLE, "PRODUCT_NAME": "$(TARGET_NAME)",
    "ASSETCATALOG_COMPILER_APPICON_NAME": "AppIcon", "LD_RUNPATH_SEARCH_PATHS": "$(inherited) @executable_path/Frameworks",
}
test_settings = {
    "GENERATE_INFOPLIST_FILE": "YES", "PRODUCT_BUNDLE_IDENTIFIER": BUNDLE + ".tests", "PRODUCT_NAME": "$(TARGET_NAME)",
    "TEST_HOST": f"$(BUILT_PRODUCTS_DIR)/{APP}.app/{APP}", "BUNDLE_LOADER": "$(TEST_HOST)",
    "LD_RUNPATH_SEARCH_PATHS": "$(inherited) @executable_path/Frameworks @loader_path/Frameworks",
}
project_id = uid("project")
app = obj("target:app", "PBXNativeTarget", buildConfigurationList=configs("app", app_settings, app_settings), buildPhases=phases("app", app_src, app_res),
          buildRules="()", dependencies="()", name=APP, productName=APP, productReference=app_ref, productType=q("com.apple.product-type.application"))
proxy = obj("proxy", "PBXContainerItemProxy", containerPortal=project_id, proxyType=1, remoteGlobalIDString=app, remoteInfo=APP)
dep = obj("dep", "PBXTargetDependency", target=app, targetProxy=proxy)
tests = obj("target:tests", "PBXNativeTarget", buildConfigurationList=configs("tests", test_settings, test_settings), buildPhases=phases("tests", test_src, []),
            buildRules="()", dependencies=ids([dep]), name=TESTS, productName=TESTS, productReference=test_ref, productType=q("com.apple.product-type.bundle.unit-test"))
obj("project", "PBXProject", attributes="{BuildIndependentTargetsInParallel = 1; LastUpgradeCheck = 1600; TargetAttributes = {%s = {TestTargetID = %s;};};}" % (tests, app),
    buildConfigurationList=project_configs, compatibilityVersion=q("Xcode 14.0"), developmentRegion="fr", hasScannedForEncodings=0,
    knownRegions="(fr, Base,)", mainGroup=main, productRefGroup=products, projectDirPath=q(""), projectRoot=q(""), targets=ids([app, tests]))

out = IOS / (APP + ".xcodeproj")
out.mkdir(exist_ok=True)
lines = ["// !$*UTF8*$!", "{", "\tarchiveVersion = 1;", "\tclasses = {", "\t};", "\tobjectVersion = 56;", "\tobjects = {"]
lines += [text for _, text in sorted(objects)]
lines += ["\t};", f"\trootObject = {project_id};", "}", ""]
(out / "project.pbxproj").write_text("\n".join(lines))


def buildable(target, name, product):
    return (f'<BuildableReference BuildableIdentifier="primary" BlueprintIdentifier="{target}" BuildableName="{product}" '
            f'BlueprintName="{name}" ReferencedContainer="container:{APP}.xcodeproj"/>')


app_b, test_b = buildable(app, APP, APP + ".app"), buildable(tests, TESTS, TESTS + ".xctest")
schemes = out / "xcshareddata/xcschemes"
schemes.mkdir(parents=True, exist_ok=True)
(schemes / f"{APP}.xcscheme").write_text(f"""<?xml version="1.0" encoding="UTF-8"?>
<Scheme LastUpgradeVersion="1600" version="1.7">
  <BuildAction parallelizeBuildables="YES" buildImplicitDependencies="YES">
    <BuildActionEntries>
      <BuildActionEntry buildForTesting="YES" buildForRunning="YES" buildForProfiling="YES" buildForArchiving="YES" buildForAnalyzing="YES">{app_b}</BuildActionEntry>
    </BuildActionEntries>
  </BuildAction>
  <TestAction buildConfiguration="Debug" selectedDebuggerIdentifier="Xcode.DebuggerFoundation.Debugger.LLDB" selectedLauncherIdentifier="Xcode.DebuggerFoundation.Launcher.LLDB" shouldUseLaunchSchemeArgsEnv="YES">
    <Testables><TestableReference skipped="NO">{test_b}</TestableReference></Testables>
  </TestAction>
  <LaunchAction buildConfiguration="Release" selectedDebuggerIdentifier="" selectedLauncherIdentifier="Xcode.IDEFoundation.Launcher.PosixSpawn" launchStyle="0" useCustomWorkingDirectory="NO" ignoresPersistentStateOnLaunch="NO" debugDocumentVersioning="YES" allowLocationSimulation="YES">
    <BuildableProductRunnable runnableDebuggingMode="0">{app_b}</BuildableProductRunnable>
  </LaunchAction>
  <ArchiveAction buildConfiguration="Release" revealArchiveInOrganizer="YES"/>
</Scheme>
""")
print(f"{out.name} généré, version {VERSION}")

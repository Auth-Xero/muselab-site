// The Windows installer in public/downloads, built by Auth-Xero/muselab-installer
// (its GitHub release has the same file). When it is replaced, change the name here and
// add the old name to OLD_WINDOWS_INSTALLERS: the download page uses the current name, and
// links to old names redirect to it (next.config.js).
const WINDOWS_INSTALLER = "MuseLab-Setup-1.1.1.exe";
const OLD_WINDOWS_INSTALLERS = ["muselab-win.exe", "MuseLab-Setup-1.1.0.1.exe"];

module.exports = { WINDOWS_INSTALLER, OLD_WINDOWS_INSTALLERS };

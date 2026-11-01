// The single version source for every artifact of a release is the repo-root
// VERSION file. This literal mirrors it for the running client (the chooser
// footer); scripts/build.mjs keeps the two in sync on every build, and the
// prerender passes the number from the VERSION file directly.
export const APP_VERSION = '1.5.0';

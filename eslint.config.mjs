const webGlobals = Object.fromEntries(
  "document window location history innerWidth Option FormData fetch DOMParser matchMedia IntersectionObserver scrollTo localStorage"
    .split(" ")
    .map((name) => [name, "readonly"]),
);
const sharedGlobals = Object.fromEntries(
  "Event URL URLSearchParams console setTimeout clearTimeout setInterval clearInterval queueMicrotask structuredClone"
    .split(" ")
    .map((name) => [name, "readonly"]),
);

export default [
  {
    files: ["**/*.{js,mjs}"],
    languageOptions: { globals: sharedGlobals },
    rules: {
      "no-undef": "error",
      "no-unused-vars": ["error", { args: "none", caughtErrors: "none" }],
      "no-unreachable": "error",
      "no-redeclare": "error",
      "no-empty": ["error", { allowEmptyCatch: true }],
      "no-dupe-keys": "error",
      "no-eval": "error",
      "no-implied-eval": "error",
      "no-new-func": "error",
    },
  },
  { files: ["dist/**/*.js", "theme/**/*.js"], languageOptions: { globals: webGlobals } },
  {
    files: ["scripts/**/*.mjs", "tests/**/*.mjs"],
    languageOptions: {
      globals: {
        process: "readonly",
        document: "readonly",
        window: "readonly",
        requestAnimationFrame: "readonly",

        location: "readonly",
        localStorage: "readonly",
      },
    },
  },
];

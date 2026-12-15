// Tests only: server-only is a Next compile-time marker, not an external service.
const Module = require("node:module");
const original = Module._load;
Module._load = function (id, ...args) {
  if (id === "server-only") return {};
  return original.call(this, id, ...args);
};

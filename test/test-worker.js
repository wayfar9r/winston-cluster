#!/usr/bin/env node

process.on("uncaughtException", function (err) {
  console.error(`Exception: ${err}`);
});

import winston from "winston";
import WinstonCluster from "../lib/winston-cluster.js";

const logger = winston.createLogger({
  transports: [
    new WinstonCluster({
      level: "info",
    }),
  ],
});

export const run = function () {
  var i = 0;

  process.on("message", function (message) {
    const level = message.level;
    const msg = message.message;
    delete message.level;
    delete message.message;
    if (message.type === "log") {
      logger.log(level, msg, message);
    } else if (message.type === "shutdown") {
      process.exit(0);
    }
  });

  return 0;
};

let callbackDone = false;

export const getCallbackDone = function () {
  return callbackDone;
};

export const clearCallbackDone = function () {
  callbackDone = false;
};

function callback() {
  callbackDone = true;
}

run();

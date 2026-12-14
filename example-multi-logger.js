#!/usr/bin/env node

import process from "node:process";

process.on("uncaughtException", function (err) {
  console.error(`Uncaught exception: ${err} ${err.stack}`);
});

import cluster, { isPrimary } from "node:cluster";
import winston from "winston";
import WinstonCluster from "./lib/winston-cluster.js";

const logLevel = "info";

if (cluster.isPrimary) {
  // Create parent thread logger
  // Other transports (ie. file writing) should be bound to this
  const firstLogger = winston.createLogger({
    transports: [
      new winston.transports.Console({
        level: logLevel,
      }),
    ],
  });

  const secondLogger = winston.createLogger({
    transports: [
      new winston.transports.Console({
        level: logLevel,
      }),
    ],
  });

  // Start child threads
  const cpuCount = (await import("os")).cpus().length;
  for (let i = 0; i < cpuCount; i++) {
    cluster.fork();
  }

  // Bind event listeners to child threads using the local logger instance
  WinstonCluster.bindListeners([firstLogger, secondLogger]);

  // Logging works as normal in the main thread
  // logger.info("Started server!");

  // Server thread logic here
  // ...
  //

  setTimeout(() => {
    Object.keys(cluster.workers).forEach((id) => {
      cluster.workers[id].disconnect();
    });
  }, 1000);
} else {
  // Create a new logger instance for the child thread using the cluster transport to
  // send data back to the parent thread.
  // Note that log level must also be set here to avoid filtering prior to sending logs back
  const logger = winston.createLogger({
    transports: [
      new WinstonCluster({
        level: logLevel,
      }),
    ],
  });

  // Logging in this instance now passed via IPC back to the parent
  // (and tagged with the worker thread ID)
  logger.info("Test Message!");

  // Client thread logic here
  // ...
}

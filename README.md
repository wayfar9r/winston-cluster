# winston-cluster

[![NPM Version](https://img.shields.io/npm/v/winston-cluster.svg)](https://www.npmjs.com/package/winston-cluster)
[![Build Status](https://travis-ci.org/ryankurte/winston-cluster.svg)](https://travis-ci.org/ryankurte/winston-cluster)
[![Dependency Status](https://david-dm.org/ryankurte/winston-cluster.svg)](https://david-dm.org/ryankurte/winston-cluster)

Winston transport for Node.js clustering.  
Uses IPC to send log information from cluster workers to the master process for file based or other single threaded logging.

## Usage

```js
#!/usr/bin/env node

import cluster from "cluster";
import winston from "winston";
import WinstonCluster from "./lib/winston-cluster.js";

const logLevel = "info";

if (cluster.isPrimary) {
  // Create parent thread logger
  // Other transports (ie. file writing) should be bound to this
  const logger = winston.createLogger({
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
  WinstonCluster.bindListeners(logger);

  // Logging works as normal in the main thread
  logger.info("Started server!");

  // Server thread logic here
  // ...
  setTimeout(() => {
    Object.keys(cluster.workers).forEach(function (id) {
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
```

## Binding Multiple Logger Instances

See `example-multi-logger.js` for an example on binding multiple logger instances.

## TODO

---

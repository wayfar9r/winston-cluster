import winston from "winston";
import WinstonTransport from "winston-transport";
import cluster from "node:cluster";

class WinstonCluster extends WinstonTransport {
  #silent = false;
  #stripColors = true;

  /**
   * Winston Cluster Log Transporter
   * @param {object} [p1] options Options for the transport
   * @param {string=} [p2="default"] loggerName Name of the cluster logger
   * @returns void
   */
  constructor(options) {
    super(options);
    this.#silent = options.silent || false;
    this.#stripColors = options.stripColors || true;
    return this;
  }
  /**
   * Core Logging method exposed to Winston.
   * @param {Logger|Logger[]} loggers Logger or array of loggers to log to
   */
  static bindListeners(loggers) {
    for (const workerId in cluster.workers) {
      const worker = cluster.workers[workerId];
      if (!worker || worker.isDead()) continue;
      WinstonCluster.bindListener(loggers, worker);
    }
  }
  /**
   * Binds a listener or a array of listeners to a worker
   * @param {Logger|Logger[]} loggers Logger or array of loggers to log to
   * @param {String} workerId Id of the worker to bind to
   */
  static bindListener(loggers, worker) {
    const loggerList = Array.isArray(loggers) ? loggers : [loggers];
    worker.on("message", function (payload) {
      if (!payload.type || payload.type !== "log") return;
      const { level, message } = payload;
      delete payload.level;
      delete payload.message;
      const meta = {
        workerId: worker.id,
        ...payload,
      };
      loggerList.forEach(function (logger) {
        logger.log(level, message, meta);
      });
    });
  }
  /*
   * Sets the Winston logger Instance
   * @param {Logger} logger - Logger instance
   */
  setBaseLogger(logger) {
    this.BaseLogger = logger;
  }
  /**
   * Core logging method exposed to Winston. Metadata is optional.
   * @param {String} level - Log Level
   * @param {String} message - Log Message
   * @param {Object} meta - Log Metadata
   * @return {Promise}
   */
  log(payload, callback) {
    if (this.#silent) return callback(null, true);
    const level = payload.level;
    let message = payload.message;
    const meta = (() => {
      const t = Object.create(null);
      for (const p of Object.keys(payload)) {
        if (!["level", "message"].includes(p)) {
          t[p] = payload[p];
        } else {
          delete payload[p];
        }
      }
      t.workerId = cluster.worker.id;
      return t;
    })();
    if (this.#stripColors)
      message = ("" + message).replace(/\u001b\[(\d+(;\d+)*)?m/g, "");
    if (!cluster.isWorker && this.BaseLogger)
      this.BaseLogger.log(level, message, meta);
    else if (cluster.isWorker) {
      process.send({
        type: "log",
        level,
        message,
        ...meta,
      });
    }
  }
}

export default WinstonCluster;

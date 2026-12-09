import assert from "node:assert";
import os from "node:os";
import cluster from "node:cluster";
import { describe, beforeEach, after, before, it } from "node:test";
import WinstonCluster from "../lib/winston-cluster.js";

//TODO: how to test with clustering ..?
//Datastore testing
describe("Winston Cluster Tests", function () {
  before(function () {
    cluster.setupPrimary({
      exec: "./test/test-worker.js",
    });

    for (let i = 0; i < os.cpus().length; i++) {
      cluster.fork();
    }
  });

  after(function () {
    for (const id in cluster.workers) {
      const worker = cluster.workers[id];
      worker.send("shutdown");
      worker.disconnect();
      worker.kill();
    }
  });

  it("is cluster master", { skip: false }, async function () {
    assert.strictEqual(true, cluster.isPrimary);
  });

  it("can bind to cluster threads", { skip: false }, async function () {});

  it(
    "should throw an error",
    { skip: true, expectFailure: "provided logger doesn't have 'log' method" },
    function () {
      WinstonCluster.bindListeners();
    },
  );

  it(
    "can send log events from worker to manager",
    { skip: false },
    async function () {
      const promises = [];

      for (const id in cluster.workers) {
        const worker = cluster.workers[id];

        const p = new Promise(function (resolve, reject) {
          //Setup message
          const message = {
            type: "log",
            level: "info",
            message: "test message",
            test: "wooo",
          };

          //Bind handler
          worker.on("message", function (msg) {
            assert.strictEqual(
              message.type,
              msg.type,
              "message.type != msg.type",
            );
            assert.strictEqual(
              message.level,
              msg.level,
              "message.level != msg.level",
            );
            assert.strictEqual(
              message.message,
              msg.message,
              "message.message != msg.msg",
            );
            assert.strictEqual(
              message.test,
              msg.test,
              "message.test != msg.test",
            );

            resolve();
          });

          //Send message to worker to cause worker to write to winston instance
          worker.send(message);
        });

        promises.push(p);
      }

      await Promise.all(promises);
    },
  );
});

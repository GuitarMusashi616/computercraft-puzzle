// The page's side of a computer: starts and stops the worker, saves files, and tracks what the screen shows.
import workerSource from "virtual:worker";

let workerUrl;
const STUCK_AFTER = 10; // seconds

export class ComputerClient {
  /**
   * @param {{storageKey: string, advanced?: boolean, onRedstone: Function, onState: Function,
   *   id?: number, files?: Record<string, string>, turtle?: () => object, onTurtle?: Function,
   *   attached?: () => {peripherals: object[], mounts: object[]}, onPeripheral?: Function, onTransmit?: Function, onDisk?: Function}} o
   * `files` are put (back) on the computer every time the level starts. `turtle` gives a turtle's current state,
   * and `attached` what the computer can reach.
   */
  constructor(o) {
    this.o = o;
    this.on = false;
    this.screen = null;
    this.worldStart = Date.now();
    this.saved = { files: {}, label: undefined };
    try { Object.assign(this.saved, JSON.parse(localStorage.getItem(o.storageKey) ?? "{}")); } catch { /* No storage, or it is corrupt: start afresh. */ }
    Object.assign(this.saved.files, o.files);
  }

  save() {
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.saveNow(), 100);
  }
  saveNow() {
    clearTimeout(this.saveTimer);
    try { localStorage.setItem(this.o.storageKey, JSON.stringify(this.saved)); } catch { /* Storage is full or blocked. Files last until the page closes. */ }
  }

  turnOn() {
    if (this.on) return;
    this.on = true;
    workerUrl ??= URL.createObjectURL(new Blob([workerSource], { type: "text/javascript" }));
    const worker = this.worker = new Worker(workerUrl);
    worker.onmessage = e => { if (worker === this.worker) this.receive(e.data); };
    worker.onerror = e => { console.error("Computer crashed:", e.message); if (worker === this.worker) this.turnOff(); };
    worker.postMessage({ type: "boot", options: { id: this.o.id, ...this.o.attached?.(), files: this.saved.files, label: this.saved.label, advanced: this.o.advanced, worldStart: this.worldStart, turtle: this.o.turtle?.() } });
    this.inputs = undefined;

    // Programs are stopped after 7 seconds of not yielding. If even that fails, pull the plug.
    let missed = 0;
    this.pong = () => { missed = 0; };
    this.watchdog = setInterval(() => {
      if (++missed > STUCK_AFTER) this.turnOff(); else worker.postMessage({ type: "ping" });
    }, 1000);
    this.o.onState();
  }

  turnOff() {
    if (!this.on) return;
    this.on = false;
    clearInterval(this.watchdog);
    this.worker.terminate();
    this.worker = null;
    this.screen = null;
    this.o.onRedstone({});
    this.o.onState();
  }

  /** Tell a turtle's program how its command went. */
  answer(id, result) { this.worker?.postMessage({ type: "turtle", id, result, state: this.o.turtle() }); }

  answerPeripheral(id, answer) { this.worker?.postMessage({ type: "peripheral", id, answer }); }
  setAttached({ peripherals, mounts }) { this.worker?.postMessage({ type: "attached", peripherals, mounts }); }
  modemMessage(...message) { this.worker?.postMessage({ type: "modem", message }); }
  diskChanged(drive, path, data) { this.worker?.postMessage({ type: "disk", drive, path, data }); }

  setInputs(inputs) {
    const text = JSON.stringify(inputs);
    if (!this.on || text === this.inputs) return;
    this.inputs = text;
    this.worker.postMessage({ type: "inputs", inputs });
  }

  reboot() { this.turnOff(); this.turnOn(); }

  queueEvent(...event) { this.worker?.postMessage({ type: "event", event }); }

  receive({ type, value }) {
    switch (type) {
      case "screen": this.screen = value; this.o.onState(); break;
      case "redstone": this.o.onRedstone(value); break;
      case "turtle": this.o.onTurtle(value); break;
      case "peripheral": this.o.onPeripheral(value); break;
      case "transmit": this.o.onTransmit(value); break;
      case "disk": this.o.onDisk(value); break;
      case "label": this.saved.label = value; this.save(); break;
      case "file":
        if (value.data === undefined) delete this.saved.files[value.path]; else this.saved.files[value.path] = value.data;
        this.save();
        break;
      case "stop": this.turnOff(); if (value === "reboot") this.turnOn(); break;
      case "pong": this.pong(); break;
    }
  }
}

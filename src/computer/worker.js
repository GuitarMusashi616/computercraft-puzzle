import { Machine } from "./machine.js";

let machine;
self.onmessage = ({ data: m }) => {
  if (m.type === "boot") {
    const post = (type, value) => self.postMessage({ type, value });
    machine = new Machine({
      ...m.options,
      onRedstone: v => post("redstone", v),
      onScreen: t => post("screen", t.snapshot()),
      onFile: (path, data) => post("file", { path, data }),
      onLabel: v => post("label", v),
      onTurtle: (id, name, args) => post("turtle", { id, name, args }),
      onPeripheral: (id, name, method, args) => post("peripheral", { id, name, method, args }),
      onTransmit: (side, channel, reply, message) => post("transmit", { side, channel, reply, message }),
      onDisk: (drive, path, data) => post("disk", { drive, path, data }),
      onStop: v => post("stop", v),
    });
  } else if (m.type === "event") {
    machine?.queueEvent(...m.event);
  } else if (m.type === "turtle") {
    machine?.turtleResponse(m.id, m.result, m.state);
  } else if (m.type === "peripheral") {
    machine?.peripheralResponse(m.id, m.answer);
  } else if (m.type === "attached") {
    machine?.setAttached(m.peripherals, m.mounts);
  } else if (m.type === "modem") {
    machine?.modemMessage(...m.message);
  } else if (m.type === "disk") {
    machine?.fs.diskChanged(m.drive, m.path, m.data);
  } else if (m.type === "inputs") {
    machine?.setInputs(m.inputs);
  } else if (m.type === "ping") {
    self.postMessage({ type: "pong", value: m.id });
  }
};

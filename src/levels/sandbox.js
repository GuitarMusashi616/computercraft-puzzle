// Not part of the game: open with ?level=sandbox to try blocks that no level uses yet.
export default {
  id: "sandbox", title: "Sandbox", goal: "Try things out", hints: ["Wooden doors open by hand."],
  camera: { target: [0.5, 1.5, 0.5], yaw: 20, pitch: 20, distance: 11 },
  build(w) {
    w.fill([-4, 0, -3], [4, 0, 3], "grass");
    w.fill([-3, 1, 0], [3, 3, 0], "planks");
    w.door(-2, 1, 0, "wood_door", "south");
    w.door(1, 1, 0, "iron_door", "south");
    w.set(2, 2, 0, "computer", { facing: "south", id: 0 });
    w.set(-2, 1, -2, "chest", { facing: "south", goal: true });
  },
};

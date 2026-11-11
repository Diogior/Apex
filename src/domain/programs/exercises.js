// Exercise catalogue for the program generator (v2).
// Plain data, no imports, shared by the web and phone apps.
// Schema follows docs/APEX_TRAINING_SPEC.md section 2, plus a few legacy fields
// that other code still reads (kind, stim) and `needs` for availability filtering.

/** @typedef {"chest"|"frontDelts"|"sideDelts"|"rearDelts"|"lats"|"upperBack"|"traps"|"erectors"|"biceps"|"triceps"|"forearms"|"neck"|"quads"|"hamstrings"|"glutes"|"adductors"|"calves"|"abs"} Muscle */
/** @typedef {"squat"|"hinge"|"lunge"|"horizontalPress"|"inclinePress"|"verticalPress"|"verticalPull"|"horizontalPull"|"pullover"|"fly"|"lateralRaise"|"frontRaise"|"rearDeltFly"|"shrug"|"curl"|"tricepsExtension"|"legCurl"|"legExtension"|"hipThrust"|"calfRaise"|"abFlexion"|"wrist"|"neck"|"mobility"} Pattern */
/** @typedef {"barbell"|"dumbbell"|"machine"|"cable"|"smith"|"bodyweight"|"plateLoaded"} Equipment */
/** @typedef {"warmup"|"feeder"|"working"|"topSet"|"backOff"|"myoRep"|"myoRepMatch"|"dropSet"|"lengthenedPartial"|"integratedPartial"} SetType */
/** @typedef {"barbell"|"rack"|"bench"|"dumbbell"|"cable"|"machine"|"smith"|"pullup_bar"|"dip_station"|"bodyweight"|"band"} Kit */
/**
 * @typedef {Object} Exercise
 * @property {string} id snake_case, never changes (saved history uses it)
 * @property {string} name
 * @property {Pattern} pattern
 * @property {(Muscle|"mobility")[]} primary first entry is the main target
 * @property {Muscle[]} secondary
 * @property {Equipment} equipment
 * @property {Kit[]} needs gym kit required, for availability filtering
 * @property {boolean} isCompound
 * @property {1|2|3|4|5} fatigueCost 1 trivial ... 5 very high
 * @property {boolean} stretchBiased loads the muscle hard at long length
 * @property {boolean} noFailure heavy free-weight compound, never taken to failure
 * @property {number} [tier] rank in the spec's list (1 = best); omitted when unranked
 * @property {"loadScaled"|"feeder"|"none"} defaultWarmupStyle
 * @property {[number, number]} repRange
 * @property {SetType[]} allowedSetTypes
 * @property {string[]} substitutes ids of other exercises for the same slot
 * @property {string[]} cues
 * @property {"compound"|"isolation"|"mobility"} kind
 * @property {number} stim 1-10 stimulus-to-fatigue estimate; higher is picked first
 */

const MACHINE_LIKE = ["machine", "cable", "plateLoaded", "smith"];

function allowedSets(e, o) {
  if (e.kind === "mobility") return ["working"];
  if (e.noFailure) return ["warmup", "working", "topSet", "backOff"];
  /** @type {SetType[]} */
  const s = e.defaultWarmupStyle === "none" ? [] : ["warmup"];
  if (o.feeder) s.push("feeder");
  s.push("working");
  if (e.isCompound) {
    s.push("topSet", "backOff");
    if (MACHINE_LIKE.includes(e.equipment)) s.push("myoRep", "dropSet");
  } else if (e.equipment !== "bodyweight") {
    s.push("myoRep", "myoRepMatch", "dropSet");
  } else if (e.pattern === "abFlexion") {
    // bodyweight core: straight sets only
  } else {
    s.push("myoRep");
  }
  if (o.llp) s.push("lengthenedPartial");
  if (o.ip) s.push("integratedPartial");
  return s;
}

// Compact builder. o: c compound, f fatigue, s stretch, nf noFailure, t tier,
// r repRange, st stim, w warmup style, sub substitutes, cue cues,
// llp lengthened partial allowed, ip integrated partial, feeder, kind.
function x(id, name, pattern, primary, secondary, equipment, needs, o) {
  const kind = o.kind || (o.c ? "compound" : "isolation");
  const e = {
    id,
    name,
    pattern,
    primary,
    secondary,
    equipment,
    needs,
    isCompound: !!o.c,
    fatigueCost: o.f,
    stretchBiased: !!o.s,
    noFailure: !!o.nf,
    ...(o.t ? { tier: o.t } : {}),
    defaultWarmupStyle: o.w || (o.feeder ? "feeder" : "loadScaled"),
    repRange: o.r,
    allowedSetTypes: [],
    substitutes: o.sub,
    cues: o.cue,
    kind,
    stim: o.st,
  };
  e.allowedSetTypes = allowedSets(e, o);
  return e;
}

/** Mobility drill: no loading, never picked by the generator. */
function mob(id, name, secondary, needs, st, sub, cue) {
  return x(id, name, "mobility", ["mobility"], secondary, "bodyweight", needs, {
    kind: "mobility", f: 1, r: [8, 15], w: "none", st, sub, cue,
  });
}

/** @type {Exercise[]} */
const LIST = [
  // Chest
  x("barbell_bench_press", "Barbell Bench Press", "horizontalPress", ["chest"], ["triceps", "frontDelts"], "barbell", ["barbell", "bench", "rack"],
    { c: 1, f: 3, nf: 1, t: 11, r: [5, 8], st: 9, sub: ["db_bench_press", "machine_chest_press", "cambered_bar_press"], cue: ["Pull your shoulder blades back and down", "Lower to mid-chest with elbows around 45 degrees", "Press up and slightly back"] }),
  x("incline_barbell_press", "Incline Barbell Press", "inclinePress", ["chest"], ["frontDelts", "triceps"], "barbell", ["barbell", "bench", "rack"],
    { c: 1, f: 3, nf: 1, t: 3, r: [6, 8], st: 9, sub: ["incline_db_press", "machine_incline_press", "barbell_bench_press"], cue: ["Set the bench low, around 30 degrees", "Touch the bar to your upper chest", "Keep your wrists stacked over your elbows"] }),
  x("incline_db_press", "Incline Dumbbell Press", "inclinePress", ["chest"], ["frontDelts", "triceps"], "dumbbell", ["dumbbell", "bench"],
    { c: 1, f: 3, s: 1, t: 3, r: [6, 8], st: 9, sub: ["incline_barbell_press", "machine_incline_press", "db_bench_press"], cue: ["Lower until you feel a deep chest stretch", "Press up and slightly together", "Keep your ribs down"] }),
  x("db_bench_press", "Dumbbell Bench Press", "horizontalPress", ["chest"], ["triceps", "frontDelts"], "dumbbell", ["dumbbell", "bench"],
    { c: 1, f: 3, s: 1, r: [6, 10], st: 8, sub: ["barbell_bench_press", "machine_chest_press", "deficit_push_up"], cue: ["Sink the dumbbells to a full stretch", "Drive them up over your chest", "Keep your back tight on the bench"] }),
  x("machine_chest_press", "Machine Chest Press", "horizontalPress", ["chest"], ["triceps", "frontDelts"], "machine", ["machine"],
    { c: 1, f: 2, r: [8, 12], st: 8, sub: ["db_bench_press", "barbell_bench_press", "push_up"], cue: ["Set the handles level with mid-chest", "Squeeze your chest as you press", "Control the way back"] }),
  x("machine_incline_press", "Machine Incline Press", "inclinePress", ["chest"], ["frontDelts", "triceps"], "machine", ["machine"],
    { c: 1, f: 2, r: [8, 12], st: 8, sub: ["incline_db_press", "incline_barbell_press", "machine_chest_press"], cue: ["Keep your shoulders pinned to the pad", "Press in a smooth arc", "Pause briefly at the stretch"] }),
  x("dips", "Weighted Dip", "horizontalPress", ["chest"], ["triceps", "frontDelts"], "bodyweight", ["dip_station"],
    { c: 1, f: 3, s: 1, t: 17, r: [6, 12], st: 8, sub: ["machine_chest_press", "db_bench_press", "push_up"], cue: ["Lean forward slightly to bias your chest", "Stop the depth where shoulders feel fine", "Add load once 10 clean reps are easy"] }),
  x("push_up", "Push-Up", "horizontalPress", ["chest"], ["triceps", "frontDelts"], "bodyweight", ["bodyweight"],
    { c: 1, f: 2, r: [10, 20], st: 6, sub: ["deficit_push_up", "machine_chest_press", "db_bench_press"], cue: ["Keep a straight line from head to heels", "Lower your chest to the floor", "Spread the floor with your hands"] }),
  x("cable_fly", "Cable Fly", "fly", ["chest"], ["frontDelts"], "cable", ["cable"],
    { f: 1, s: 1, r: [10, 15], st: 9, sub: ["pec_deck", "db_fly", "low_high_cable_fly"], cue: ["Open wide until your chest stretches", "Hug a barrel with soft elbows", "Squeeze the hands together at the end"] }),
  x("pec_deck", "Pec Deck", "fly", ["chest"], [], "machine", ["machine"],
    { f: 1, t: 19, r: [10, 15], st: 8, ip: 1, sub: ["cable_fly", "db_fly", "low_high_cable_fly"], cue: ["Keep your chest tall and shoulders down", "Bring the pads together in a smooth arc", "Do not let the stack slam"] }),
  x("low_high_cable_fly", "Low-to-High Cable Fly", "fly", ["chest"], ["frontDelts"], "cable", ["cable"],
    { f: 1, r: [10, 15], st: 7, sub: ["cable_fly", "pec_deck", "db_fly"], cue: ["Sweep your hands up toward chin height", "Keep a slight bend in your elbows", "Lead with your upper chest"] }),
  x("db_fly", "Dumbbell Fly", "fly", ["chest"], [], "dumbbell", ["dumbbell", "bench"],
    { f: 2, s: 1, r: [10, 15], st: 7, llp: 1, sub: ["cable_fly", "pec_deck", "low_high_cable_fly"], cue: ["Arc the weights out and down to a deep stretch", "Keep elbows slightly bent and fixed", "Bring them back over your chest"] }),
  x("cambered_bar_press", "Cambered Bar Press", "horizontalPress", ["chest"], ["triceps", "frontDelts"], "barbell", ["barbell", "bench", "rack"],
    { c: 1, f: 3, s: 1, nf: 1, r: [6, 10], st: 8, sub: ["barbell_bench_press", "db_bench_press", "deficit_push_up"], cue: ["Lower deeper than a straight bar allows", "Keep your elbows under the bar", "Drive up with control"] }),
  x("deficit_push_up", "Deficit Push-Up", "horizontalPress", ["chest"], ["triceps", "frontDelts"], "bodyweight", ["bodyweight"],
    { c: 1, f: 2, s: 1, r: [8, 15], st: 7, sub: ["push_up", "db_bench_press", "machine_chest_press"], cue: ["Hands on raised grips so your chest drops below them", "Pause in the bottom stretch", "Press up without flaring"] }),

  // Back
  x("pull_up", "Pull-Up", "verticalPull", ["lats"], ["biceps", "rearDelts"], "bodyweight", ["pullup_bar"],
    { c: 1, f: 2, s: 1, t: 2, r: [6, 12], st: 9, llp: 1, sub: ["lat_pulldown", "machine_pullover", "straight_arm_pulldown"], cue: ["Start from a full dead hang", "Drive your elbows down to your ribs", "Add load once 8 to 10 clean reps are easy"] }),
  x("lat_pulldown", "Lat Pulldown", "verticalPull", ["lats"], ["biceps", "rearDelts"], "cable", ["cable"],
    { c: 1, f: 2, s: 1, t: 2, r: [8, 12], st: 8, llp: 1, feeder: 1, sub: ["pull_up", "machine_pullover", "straight_arm_pulldown"], cue: ["Drive elbows to your hips", "Stretch fully at the top", "Keep your chest up, no swinging"] }),
  x("barbell_row", "Barbell Row", "horizontalPull", ["upperBack", "lats"], ["biceps", "rearDelts", "erectors"], "barbell", ["barbell"],
    { c: 1, f: 4, nf: 1, r: [6, 10], st: 9, sub: ["tbar_row", "chest_supported_db_row", "machine_row"], cue: ["Hinge and hold a flat back", "Pull the bar to your lower ribs", "Stop a rep or two short of form breaking"] }),
  x("tbar_row", "Chest-Supported T-Bar Row", "horizontalPull", ["upperBack", "lats"], ["biceps", "rearDelts"], "plateLoaded", ["machine"],
    { c: 1, f: 2, t: 5, r: [8, 12], st: 9, llp: 1, sub: ["chest_supported_db_row", "machine_row", "seated_cable_row"], cue: ["Keep your elbows around 45 degrees", "Pull toward your lower chest", "Let your shoulder blades stretch forward"] }),
  x("seated_cable_row", "Seated Cable Row", "horizontalPull", ["lats", "upperBack"], ["biceps", "rearDelts"], "cable", ["cable"],
    { c: 1, f: 2, s: 1, r: [8, 12], st: 8, llp: 1, sub: ["machine_row", "tbar_row", "single_arm_db_row"], cue: ["Reach forward for a full stretch", "Pull the handle to your belly", "Keep your torso still"] }),
  x("chest_supported_db_row", "Chest-Supported Dumbbell Row", "horizontalPull", ["upperBack", "lats"], ["biceps", "rearDelts"], "dumbbell", ["dumbbell", "bench"],
    { c: 1, f: 2, r: [8, 12], st: 8, llp: 1, sub: ["tbar_row", "machine_row", "single_arm_db_row"], cue: ["Chest glued to the pad", "Row your elbows back and slightly out", "Lower to a full stretch"] }),
  x("single_arm_db_row", "Single-Arm Dumbbell Row", "horizontalPull", ["lats", "upperBack"], ["biceps", "rearDelts"], "dumbbell", ["dumbbell", "bench"],
    { c: 1, f: 2, s: 1, r: [8, 12], st: 8, llp: 1, sub: ["seated_cable_row", "chest_supported_db_row", "machine_row"], cue: ["Brace on the bench with a flat back", "Pull the weight toward your hip", "Let it hang long at the bottom"] }),
  x("machine_row", "Machine Row", "horizontalPull", ["upperBack", "lats"], ["biceps", "rearDelts"], "machine", ["machine"],
    { c: 1, f: 2, r: [8, 12], st: 8, llp: 1, sub: ["tbar_row", "seated_cable_row", "chest_supported_db_row"], cue: ["Set the pad so your chest is supported", "Squeeze your shoulder blades together", "Control the stretch on the way out"] }),
  x("straight_arm_pulldown", "Straight-Arm Pulldown", "pullover", ["lats"], [], "cable", ["cable"],
    { f: 1, s: 1, r: [10, 15], st: 7, llp: 1, sub: ["machine_pullover", "db_pullover", "lat_pulldown"], cue: ["Arms long with a soft bend", "Sweep the bar down to your thighs", "Keep your ribs down"] }),
  x("db_pullover", "Dumbbell Pullover", "pullover", ["lats"], ["chest", "triceps"], "dumbbell", ["dumbbell", "bench"],
    { f: 2, s: 1, r: [10, 15], st: 7, llp: 1, sub: ["machine_pullover", "straight_arm_pulldown", "lat_pulldown"], cue: ["Lower the weight back behind your head", "Pull it back over with straight-ish arms", "Keep your hips down"] }),
  x("machine_pullover", "Machine Pullover", "pullover", ["lats"], ["triceps"], "machine", ["machine"],
    { f: 1, s: 1, t: 25, r: [8, 15], st: 8, llp: 1, sub: ["straight_arm_pulldown", "db_pullover", "lat_pulldown"], cue: ["Let your arms reach back to a full stretch", "Drive your elbows down and in", "Move slowly through the stretch"] }),

  // Rear delts, traps and lower back
  x("reverse_pec_deck", "Reverse Pec Deck", "rearDeltFly", ["rearDelts"], ["upperBack", "traps"], "machine", ["machine"],
    { f: 1, t: 18, r: [10, 20], st: 8, sub: ["face_pull", "db_rear_delt_fly", "band_pull_apart"], cue: ["Reach forward, then sweep out wide", "Keep your shoulders away from your ears", "Stay light on the grip"] }),
  x("face_pull", "Face Pull", "rearDeltFly", ["rearDelts"], ["upperBack", "traps"], "cable", ["cable"],
    { f: 1, r: [12, 20], st: 8, sub: ["reverse_pec_deck", "db_rear_delt_fly", "band_pull_apart"], cue: ["Pull the rope toward your forehead", "Spread the ends apart at the finish", "Elbows high, wrists neutral"] }),
  x("db_rear_delt_fly", "Bent-Over Rear Delt Fly", "rearDeltFly", ["rearDelts"], ["upperBack"], "dumbbell", ["dumbbell"],
    { f: 1, r: [12, 20], st: 7, sub: ["reverse_pec_deck", "face_pull", "band_pull_apart"], cue: ["Hinge until your torso is near parallel", "Lead with your elbows, not your hands", "Pause at the top"] }),
  x("db_shrug", "Dumbbell Shrug", "shrug", ["traps"], ["forearms"], "dumbbell", ["dumbbell"],
    { f: 1, t: 24, r: [8, 15], st: 7, sub: ["barbell_shrug", "face_pull", "reverse_pec_deck"], cue: ["Lift straight up toward your ears", "Pause at the top", "Lower to a full stretch"] }),
  x("barbell_shrug", "Barbell Shrug", "shrug", ["traps"], ["forearms"], "barbell", ["barbell"],
    { f: 2, r: [8, 15], st: 7, sub: ["db_shrug", "face_pull", "reverse_pec_deck"], cue: ["Keep arms straight and shrug tall", "No rolling, just up and down", "Hold the top for a beat"] }),
  x("back_extension", "Back Extension", "hinge", ["erectors"], ["glutes", "hamstrings"], "bodyweight", ["bench"],
    { c: 1, f: 2, r: [10, 15], st: 6, sub: ["romanian_deadlift", "db_romanian_deadlift", "deadlift"], cue: ["Hinge at the hips, keep your spine long", "Rise until your body forms a straight line", "Do not overextend at the top"] }),

  // Shoulders
  x("overhead_press", "Standing Overhead Press", "verticalPress", ["frontDelts"], ["sideDelts", "triceps"], "barbell", ["barbell", "rack"],
    { c: 1, f: 3, nf: 1, t: 13, r: [5, 8], st: 9, sub: ["db_shoulder_press", "machine_shoulder_press", "incline_barbell_press"], cue: ["Squeeze your glutes and brace", "Press the bar in a straight line over your head", "Push your head through at the top"] }),
  x("db_shoulder_press", "Seated Dumbbell Shoulder Press", "verticalPress", ["frontDelts"], ["sideDelts", "triceps"], "dumbbell", ["dumbbell", "bench"],
    { c: 1, f: 2, r: [6, 10], st: 9, sub: ["machine_shoulder_press", "overhead_press", "incline_db_press"], cue: ["Set the back pad nearly upright", "Lower to ear level", "Press up without clanging the bells"] }),
  x("machine_shoulder_press", "Machine Shoulder Press", "verticalPress", ["frontDelts"], ["sideDelts", "triceps"], "machine", ["machine"],
    { c: 1, f: 2, r: [6, 10], st: 8, sub: ["db_shoulder_press", "overhead_press", "machine_incline_press"], cue: ["Adjust the seat so handles start at shoulder height", "Press up smoothly", "Keep your ribs stacked over your hips"] }),
  x("front_raise", "Dumbbell Front Raise", "frontRaise", ["frontDelts"], ["chest"], "dumbbell", ["dumbbell"],
    { f: 1, r: [10, 15], st: 5, sub: ["machine_shoulder_press", "db_shoulder_press", "cable_y_raise"], cue: ["Raise to eye level with no swing", "Keep a slight elbow bend", "Lower under control"] }),
  x("cable_lateral_raise", "Cable Lateral Raise", "lateralRaise", ["sideDelts"], [], "cable", ["cable"],
    { f: 1, s: 1, t: 6, r: [10, 20], st: 9, sub: ["db_lateral_raise", "machine_lateral_raise", "cable_y_raise"], cue: ["Use a high handle for tension at the bottom", "Lead with your elbow", "Raise to just above shoulder height"] }),
  x("db_lateral_raise", "Dumbbell Lateral Raise", "lateralRaise", ["sideDelts"], [], "dumbbell", ["dumbbell"],
    { f: 1, r: [10, 20], st: 8, sub: ["cable_lateral_raise", "super_rom_lateral_raise", "machine_lateral_raise"], cue: ["Lean slightly and raise out to the sides", "Pour the dumbbells out like a jug", "Do not shrug"] }),
  x("machine_lateral_raise", "Machine Lateral Raise", "lateralRaise", ["sideDelts"], [], "machine", ["machine"],
    { f: 1, r: [10, 20], st: 8, sub: ["cable_lateral_raise", "db_lateral_raise", "cable_y_raise"], cue: ["Keep your elbows against the pads", "Raise smoothly to shoulder height", "Control the descent"] }),
  x("cable_y_raise", "Cross-Body Cable Y-Raise", "lateralRaise", ["sideDelts"], ["rearDelts", "traps"], "cable", ["cable"],
    { f: 1, s: 1, r: [10, 20], st: 8, sub: ["cable_lateral_raise", "super_rom_lateral_raise", "db_lateral_raise"], cue: ["Pull across and up in a Y path", "Keep tension through the whole arc", "Finish with thumbs slightly up"] }),
  x("super_rom_lateral_raise", "Super-ROM Lateral Raise", "lateralRaise", ["sideDelts"], ["traps"], "dumbbell", ["dumbbell"],
    { f: 1, s: 1, r: [10, 20], st: 8, sub: ["db_lateral_raise", "cable_lateral_raise", "cable_y_raise"], cue: ["Start with the weights crossed in front", "Sweep past shoulder height toward overhead", "Stay smooth and strict"] }),

  // Biceps
  x("incline_db_curl", "Incline Dumbbell Curl", "curl", ["biceps"], [], "dumbbell", ["dumbbell", "bench"],
    { f: 1, s: 1, r: [8, 15], st: 9, sub: ["bayesian_curl", "lying_db_curl", "preacher_curl"], cue: ["Let your arms hang behind your torso", "Curl without moving your elbows forward", "Lower to a full stretch"] }),
  x("bayesian_curl", "Behind-the-Body Cable Curl", "curl", ["biceps"], [], "cable", ["cable"],
    { f: 1, s: 1, t: 15, r: [8, 15], st: 9, sub: ["incline_db_curl", "lying_db_curl", "cable_curl"], cue: ["Face away from the stack, arm behind you", "Curl up without swinging", "Feel the stretch at the bottom"] }),
  x("barbell_curl", "Barbell Curl", "curl", ["biceps"], ["forearms"], "barbell", ["barbell"],
    { f: 2, r: [8, 12], st: 8, sub: ["cable_curl", "incline_db_curl", "preacher_curl"], cue: ["Pin your elbows to your sides", "Squeeze at the top", "Lower for two to three seconds"] }),
  x("preacher_curl", "Preacher Curl", "curl", ["biceps"], [], "machine", ["machine"],
    { f: 1, s: 1, t: 7, r: [6, 12], st: 8, sub: ["bayesian_curl", "incline_db_curl", "cable_curl"], cue: ["Rest your upper arms flat on the pad", "Lower all the way down", "Curl without lifting your shoulders"] }),
  x("cable_curl", "Cable Curl", "curl", ["biceps"], [], "cable", ["cable"],
    { f: 1, r: [8, 15], st: 8, sub: ["bayesian_curl", "barbell_curl", "preacher_curl"], cue: ["Keep constant tension on the cable", "Elbows stay by your sides", "Squeeze hard at the top"] }),
  x("hammer_curl", "Hammer Curl", "curl", ["biceps"], ["forearms"], "dumbbell", ["dumbbell"],
    { f: 1, r: [8, 12], st: 7, sub: ["cable_curl", "incline_db_curl", "lying_db_curl"], cue: ["Keep a neutral, thumbs-up grip", "Curl across without swinging", "Lower under control"] }),
  x("lying_db_curl", "Lying Dumbbell Curl", "curl", ["biceps"], [], "dumbbell", ["dumbbell", "bench"],
    { f: 1, s: 1, r: [8, 15], st: 8, sub: ["incline_db_curl", "bayesian_curl", "preacher_curl"], cue: ["Lie back with arms hanging straight down", "Curl up while your elbows stay put", "Slow, deep lowering"] }),

  // Triceps
  x("close_grip_bench", "Close-Grip Bench Press", "horizontalPress", ["triceps"], ["chest", "frontDelts"], "barbell", ["barbell", "bench", "rack"],
    { c: 1, f: 3, nf: 1, r: [6, 10], st: 8, sub: ["dips", "rope_pushdown", "skull_crusher"], cue: ["Hands just inside shoulder width", "Tuck your elbows close", "Press hard through your triceps"] }),
  x("overhead_cable_extension", "Overhead Cable Extension", "tricepsExtension", ["triceps"], [], "cable", ["cable"],
    { f: 1, s: 1, t: 8, r: [8, 15], st: 9, sub: ["db_overhead_extension", "skull_crusher", "rope_pushdown"], cue: ["Elbows point forward and stay high", "Reach back for a full stretch", "Extend until your arms lock out"] }),
  x("rope_pushdown", "Rope Pushdown", "tricepsExtension", ["triceps"], [], "cable", ["cable"],
    { f: 1, r: [10, 15], st: 8, sub: ["overhead_cable_extension", "skull_crusher", "db_overhead_extension"], cue: ["Elbows fixed at your sides", "Spread the rope at the bottom", "Do not lean over the stack"] }),
  x("skull_crusher", "EZ-Bar Skull Crusher", "tricepsExtension", ["triceps"], [], "barbell", ["barbell", "bench"],
    { f: 2, s: 1, r: [8, 12], st: 8, sub: ["overhead_cable_extension", "db_overhead_extension", "rope_pushdown"], cue: ["Lower the bar just behind your head", "Keep upper arms still", "Extend without flaring your elbows"] }),
  x("db_overhead_extension", "Dumbbell Overhead Extension", "tricepsExtension", ["triceps"], [], "dumbbell", ["dumbbell"],
    { f: 1, s: 1, r: [8, 15], st: 8, sub: ["overhead_cable_extension", "skull_crusher", "rope_pushdown"], cue: ["Hold one dumbbell with both hands overhead", "Lower behind your head to a deep stretch", "Press back up with elbows in"] }),

  // Quads
  x("back_squat", "Back Squat", "squat", ["quads"], ["glutes", "hamstrings", "erectors"], "barbell", ["barbell", "rack"],
    { c: 1, f: 4, s: 1, nf: 1, t: 1, r: [5, 8], st: 10, sub: ["hack_squat", "pendulum_squat", "smith_squat", "bulgarian_split_squat"], cue: ["Brace hard before you descend", "Sit between your hips to full depth", "Drive up keeping your chest tall"] }),
  x("front_squat", "Front Squat", "squat", ["quads"], ["glutes", "erectors"], "barbell", ["barbell", "rack"],
    { c: 1, f: 4, s: 1, nf: 1, r: [5, 8], st: 9, sub: ["back_squat", "hack_squat", "smith_squat"], cue: ["Keep your elbows high", "Stay upright through the whole rep", "Descend deep and controlled"] }),
  x("hack_squat", "Hack Squat", "squat", ["quads"], ["glutes"], "plateLoaded", ["machine"],
    { c: 1, f: 3, s: 1, r: [6, 12], st: 9, sub: ["pendulum_squat", "leg_press", "back_squat", "smith_squat"], cue: ["Feet low and forward for more quad", "Drop deep with heels down", "Drive up without locking hard"] }),
  x("pendulum_squat", "Pendulum Squat", "squat", ["quads"], ["glutes"], "plateLoaded", ["machine"],
    { c: 1, f: 3, s: 1, r: [6, 12], st: 9, sub: ["hack_squat", "leg_press", "belt_squat", "back_squat"], cue: ["Sink into the deepest range you control", "Keep your torso against the pad", "Push the floor away"] }),
  x("smith_squat", "Smith Machine Squat", "squat", ["quads"], ["glutes"], "smith", ["smith"],
    { c: 1, f: 3, s: 1, r: [6, 12], st: 8, sub: ["hack_squat", "leg_press", "back_squat", "bulgarian_split_squat"], cue: ["Place your feet slightly forward of the bar", "Squat deep, heels planted", "Press up in a straight line"] }),
  x("leg_press", "Leg Press", "squat", ["quads"], ["glutes"], "plateLoaded", ["machine"],
    { c: 1, f: 3, r: [8, 15], st: 8, sub: ["hack_squat", "belt_squat", "pendulum_squat", "smith_squat"], cue: ["Lower until your knees are well bent", "Keep your hips down on the seat", "Press through your whole foot"] }),
  x("belt_squat", "Belt Squat", "squat", ["quads"], ["glutes"], "machine", ["machine"],
    { c: 1, f: 2, s: 1, r: [8, 15], st: 8, sub: ["leg_press", "hack_squat", "pendulum_squat"], cue: ["Stand tall with the load hanging at your hips", "Sit deep with an upright torso", "Drive up smoothly"] }),
  x("bulgarian_split_squat", "Bulgarian Split Squat", "squat", ["quads"], ["glutes"], "dumbbell", ["dumbbell", "bench"],
    { c: 1, f: 3, s: 1, r: [8, 12], st: 9, sub: ["walking_lunge", "hack_squat", "smith_squat"], cue: ["Lean slightly forward and drop straight down", "Front heel stays planted", "Push through the front leg"] }),
  x("goblet_squat", "Goblet Squat", "squat", ["quads"], ["glutes"], "dumbbell", ["dumbbell"],
    { c: 1, f: 2, r: [8, 15], st: 7, sub: ["leg_press", "bulgarian_split_squat", "belt_squat"], cue: ["Hold the dumbbell tight to your chest", "Sit down between your knees", "Keep your chest up"] }),
  x("leg_extension", "Leg Extension", "legExtension", ["quads"], [], "machine", ["machine"],
    { f: 1, t: 9, r: [8, 15], st: 7, sub: ["hack_squat", "leg_press", "belt_squat"], cue: ["Set the seat back so your hips stay down", "Squeeze your quads at the top", "Lower slowly"] }),

  // Hamstrings, glutes and adductors
  x("deadlift", "Deadlift", "hinge", ["hamstrings", "glutes", "erectors"], ["traps", "lats", "forearms"], "barbell", ["barbell"],
    { c: 1, f: 5, nf: 1, t: 14, r: [3, 6], st: 9, sub: ["romanian_deadlift", "db_romanian_deadlift", "back_extension"], cue: ["Pull the slack out of the bar first", "Push the floor away, bar close to your legs", "Lock out with your glutes"] }),
  x("romanian_deadlift", "Romanian Deadlift", "hinge", ["hamstrings", "glutes"], ["erectors", "lats"], "barbell", ["barbell"],
    { c: 1, f: 4, s: 1, nf: 1, t: 4, r: [6, 10], st: 9, sub: ["db_romanian_deadlift", "deadlift", "back_extension"], cue: ["Push your hips back with soft knees", "Lower until your hamstrings are fully stretched", "Keep the bar dragging along your legs"] }),
  x("db_romanian_deadlift", "Dumbbell Romanian Deadlift", "hinge", ["hamstrings", "glutes"], ["erectors"], "dumbbell", ["dumbbell"],
    { c: 1, f: 3, s: 1, r: [8, 12], st: 8, sub: ["romanian_deadlift", "back_extension", "seated_leg_curl"], cue: ["Hips back, flat back", "Lower to mid-shin or your stretch limit", "Squeeze your glutes to stand"] }),
  x("seated_leg_curl", "Seated Leg Curl", "legCurl", ["hamstrings"], [], "machine", ["machine"],
    { f: 1, s: 1, t: 10, r: [8, 15], st: 9, llp: 1, sub: ["lying_leg_curl", "db_romanian_deadlift", "romanian_deadlift"], cue: ["Lean forward over your thighs for more stretch", "Curl the pad all the way under you", "Return slowly to full extension"] }),
  x("lying_leg_curl", "Lying Leg Curl", "legCurl", ["hamstrings"], ["calves"], "machine", ["machine"],
    { f: 1, r: [8, 15], st: 8, llp: 1, sub: ["seated_leg_curl", "db_romanian_deadlift", "romanian_deadlift"], cue: ["Keep your hips pressed into the pad", "Curl toward your glutes", "Lower for a full count"] }),
  x("hip_thrust", "Barbell Hip Thrust", "hipThrust", ["glutes"], ["hamstrings"], "barbell", ["barbell", "bench"],
    { c: 1, f: 3, t: 16, r: [6, 12], st: 9, sub: ["machine_hip_thrust", "glute_bridge", "cable_kickback"], cue: ["Tuck your chin and ribs down", "Drive through your heels to full hip extension", "Pause and squeeze at the top"] }),
  x("machine_hip_thrust", "Machine Hip Thrust", "hipThrust", ["glutes"], ["hamstrings"], "machine", ["machine"],
    { c: 1, f: 2, t: 16, r: [8, 15], st: 9, sub: ["hip_thrust", "glute_bridge", "cable_kickback"], cue: ["Set your upper back firmly on the pad", "Press up until your hips are level", "Squeeze your glutes hard at the top"] }),
  x("walking_lunge", "Walking Lunge", "lunge", ["glutes", "quads"], ["hamstrings", "adductors"], "dumbbell", ["dumbbell"],
    { c: 1, f: 3, s: 1, t: 12, r: [8, 12], st: 8, sub: ["bulgarian_split_squat", "smith_squat", "leg_press"], cue: ["Take long steps and lean slightly forward", "Drop your back knee toward the floor", "Drive through the front heel"] }),
  x("glute_bridge", "Single-Leg Glute Bridge", "hipThrust", ["glutes"], ["hamstrings"], "bodyweight", ["bodyweight"],
    { f: 1, r: [10, 20], st: 6, sub: ["hip_thrust", "machine_hip_thrust", "cable_kickback"], cue: ["Plant your heel close to your hips", "Lift until your body is straight", "Squeeze, then lower slowly"] }),
  x("cable_kickback", "Cable Glute Kickback", "hipThrust", ["glutes"], ["hamstrings"], "cable", ["cable"],
    { f: 1, r: [10, 20], st: 7, sub: ["hip_thrust", "machine_hip_thrust", "glute_bridge"], cue: ["Brace on the stack and keep your back flat", "Kick back and slightly out", "Squeeze at full extension"] }),
  x("hip_adduction", "Hip Adduction Machine", "squat", ["adductors"], [], "machine", ["machine"],
    { f: 1, s: 1, r: [10, 20], st: 6, sub: ["bulgarian_split_squat", "walking_lunge", "belt_squat"], cue: ["Sit tall and open to a comfortable stretch", "Squeeze your knees together", "Control the return"] }),

  // Calves
  x("standing_calf_raise", "Standing Calf Raise", "calfRaise", ["calves"], [], "machine", ["machine"],
    { f: 1, s: 1, t: 23, r: [10, 20], st: 8, sub: ["seated_calf_raise", "db_calf_raise"], cue: ["Pause in the bottom stretch", "Rise onto the balls of your feet", "Full range every rep"] }),
  x("seated_calf_raise", "Seated Calf Raise", "calfRaise", ["calves"], [], "machine", ["machine"],
    { f: 1, r: [10, 20], st: 7, sub: ["standing_calf_raise", "db_calf_raise"], cue: ["Drop your heels as low as you can", "Press up and hold a beat", "No bouncing"] }),
  x("db_calf_raise", "Single-Leg Dumbbell Calf Raise", "calfRaise", ["calves"], [], "dumbbell", ["dumbbell"],
    { f: 1, s: 1, r: [10, 20], st: 7, sub: ["standing_calf_raise", "seated_calf_raise"], cue: ["Hold a rail for balance", "Stretch low, rise high", "Slow on the way down"] }),

  // Abs
  x("cable_crunch", "Cable Crunch", "abFlexion", ["abs"], [], "cable", ["cable"],
    { f: 1, t: 20, r: [10, 20], st: 8, sub: ["hanging_leg_raise", "ab_wheel", "dead_bug"], cue: ["Round your spine, bringing ribs toward hips", "Keep your hips still", "Exhale hard at the bottom"] }),
  x("hanging_leg_raise", "Hanging Leg Raise", "abFlexion", ["abs"], [], "bodyweight", ["pullup_bar"],
    { f: 1, r: [8, 15], st: 8, w: "none", sub: ["cable_crunch", "ab_wheel", "dead_bug"], cue: ["Tilt your pelvis up, not just your legs", "Avoid swinging", "Lower slowly"] }),
  x("ab_wheel", "Ab Wheel Rollout", "abFlexion", ["abs"], ["lats"], "bodyweight", ["bodyweight"],
    { f: 1, r: [8, 15], st: 7, w: "none", sub: ["cable_crunch", "hanging_leg_raise", "dead_bug"], cue: ["Keep your ribs tucked toward your pelvis", "Roll out only as far as your back stays flat", "Pull back with your abs"] }),
  x("dead_bug", "Dead Bug", "abFlexion", ["abs"], [], "bodyweight", ["bodyweight"],
    { f: 1, r: [8, 15], st: 5, w: "none", sub: ["ab_wheel", "hanging_leg_raise", "cable_crunch"], cue: ["Press your low back into the floor", "Move opposite arm and leg slowly", "Breathe out as you extend"] }),

  // Neck and forearms
  x("neck_curl", "Neck Curl", "neck", ["neck"], [], "bodyweight", ["bench"],
    { f: 1, t: 21, r: [10, 15], st: 5, sub: ["neck_extension", "db_shrug"], cue: ["Use light, controlled loading only", "Tuck your chin slowly", "No jerking, full control"] }),
  x("neck_extension", "Neck Extension", "neck", ["neck"], ["traps"], "bodyweight", ["bench"],
    { f: 1, t: 21, r: [10, 15], st: 5, sub: ["neck_curl", "db_shrug"], cue: ["Lie face down with your head off the bench edge", "Lift your head smoothly", "Keep the load light and the tempo slow"] }),
  x("wrist_curl", "Wrist Curl", "wrist", ["forearms"], [], "dumbbell", ["dumbbell"],
    { f: 1, t: 22, r: [10, 20], st: 5, sub: ["wrist_extension", "hammer_curl"], cue: ["Rest your forearm on your thigh or bench", "Let the weight roll to your fingertips", "Curl up through your whole wrist"] }),
  x("wrist_extension", "Wrist Extension", "wrist", ["forearms"], [], "dumbbell", ["dumbbell"],
    { f: 1, t: 22, r: [10, 20], st: 5, sub: ["wrist_curl", "hammer_curl"], cue: ["Palm down, forearm supported", "Lift the back of your hand slowly", "Lower to a full stretch"] }),

  // Mobility and prehab (On Demand only; the generator never picks these)
  mob("cat_cow", "Cat-Cow", [], ["bodyweight"], 3, ["worlds_greatest_stretch", "hip_90_90", "wall_slide"], ["Move one vertebra at a time", "Breathe in rhythm with the motion"]),
  mob("worlds_greatest_stretch", "World's Greatest Stretch", [], ["bodyweight"], 3, ["cat_cow", "hip_90_90", "wall_slide"], ["Step into a deep lunge", "Rotate and reach toward the ceiling"]),
  mob("hip_90_90", "90/90 Hip Switch", [], ["bodyweight"], 3, ["worlds_greatest_stretch", "cat_cow", "wall_slide"], ["Sit tall as you switch sides", "Keep both knees low and controlled"]),
  mob("wall_slide", "Wall Slide", [], ["bodyweight"], 3, ["band_pull_apart", "cat_cow", "worlds_greatest_stretch"], ["Keep your ribs and lower back against the wall", "Slide your arms up without shrugging"]),
  mob("band_pull_apart", "Band Pull-Apart", ["rearDelts"], ["band"], 4, ["band_external_rotation", "wall_slide", "cat_cow"], ["Pull the band to your chest, squeezing your back", "Keep your shoulders down"]),
  mob("band_external_rotation", "Banded External Rotation", [], ["band"], 4, ["band_pull_apart", "wall_slide", "cat_cow"], ["Pin your elbow to your side", "Rotate out slowly and return with control"]),
  mob("terminal_knee_extension", "Terminal Knee Extension", ["quads"], ["band"], 4, ["spanish_squat", "hip_90_90", "worlds_greatest_stretch"], ["Start with a slight knee bend", "Straighten fully and squeeze your quad"]),
  mob("spanish_squat", "Banded Spanish Squat", ["quads"], ["band"], 4, ["terminal_knee_extension", "hip_90_90", "worlds_greatest_stretch"], ["Sit back against the band tension", "Keep your shins vertical and chest up"]),
];

/** @type {Record<string, Exercise>} */
export const EXERCISES = Object.fromEntries(LIST.map((e) => [e.id, e]));
export const EXERCISE_LIST = LIST;

/** The 18 trainable muscles from the training spec. */
export const MUSCLES = [
  "chest", "frontDelts", "sideDelts", "rearDelts",
  "lats", "upperBack", "traps", "erectors",
  "biceps", "triceps", "forearms", "neck",
  "quads", "hamstrings", "glutes", "adductors", "calves", "abs",
];

/** What each equipment setting makes available. */
export const EQUIPMENT_PRESETS = {
  full_gym: ["barbell", "rack", "bench", "dumbbell", "cable", "machine", "smith", "pullup_bar", "dip_station", "bodyweight", "band"],
  barbell_home: ["barbell", "rack", "bench", "dumbbell", "pullup_bar", "bodyweight", "band"],
  dumbbells: ["dumbbell", "bench", "bodyweight", "band"],
};

export const MUSCLE_LABELS = {
  chest: "Chest",
  frontDelts: "Front delts",
  sideDelts: "Side delts",
  rearDelts: "Rear delts",
  lats: "Lats",
  upperBack: "Upper back",
  traps: "Traps",
  erectors: "Lower back",
  biceps: "Biceps",
  triceps: "Triceps",
  forearms: "Forearms",
  neck: "Neck",
  quads: "Quads",
  hamstrings: "Hamstrings",
  glutes: "Glutes",
  adductors: "Adductors",
  calves: "Calves",
  abs: "Abs",
  mobility: "Mobility",
};

export const EQUIPMENT_LABELS = {
  barbell: "Barbell",
  rack: "Squat rack",
  bench: "Bench",
  dumbbell: "Dumbbells",
  cable: "Cable machine",
  machine: "Machines",
  smith: "Smith machine",
  pullup_bar: "Pull-up bar",
  dip_station: "Dip station",
  bodyweight: "Bodyweight",
  band: "Resistance band",
};

/** True when every piece of kit the exercise needs is available. */
export function isAvailable(exercise, available) {
  return exercise.needs.every((e) => available.includes(e));
}

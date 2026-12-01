const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..");
const context = { window: {}, console };

for (const file of ["birthdays.js", "birthday-core.js", "birthday-filter.js"]) {
  vm.runInNewContext(
    fs.readFileSync(path.join(root, file), "utf8"),
    context,
    { filename: file }
  );
}

const core = context.window.BirthdayCore;
const filters = context.window.BirthdayFilters;
const data = context.window.BIRTHDAY_DATA;
const issues = core.validateData();
const allIds = [
  ...data.characters.map(character => character.id),
  ...data.voiceActors.map(actor => actor.id),
];

if (new Set(allIds).size !== allIds.length) {
  issues.push("角色与声优 ID 存在重复。");
}

if (!data.characters.length || !data.voiceActors.length) {
  issues.push("角色或声优数据为空。");
}

const subjects = core.getBirthdaySubjects();
const workIds = core.getWorks().map(work => work.id);
const projectSekaiId = "project-sekai";
const projectSekaiCharacters = data.characters.filter(
  character => character.workId === projectSekaiId
);
const projectSekaiActorIds = new Set(
  projectSekaiCharacters.flatMap(character =>
    character.voiceCredits.map(credit => credit.voiceActorId)
  )
);
const projectSekaiExpected =
  projectSekaiCharacters.length + projectSekaiActorIds.size;
const filterState = {
  showCharacters: true,
  showVoiceActors: true,
  workIds: [projectSekaiId],
};

if (filters.filterSubjects(subjects, filterState).length !== projectSekaiExpected) {
  issues.push("作品多选筛选结果不正确。");
}

if (filters.filterSubjects(subjects, { ...filterState, workIds: [] }).length !== 0) {
  issues.push("作品全不选时仍返回了生日主体。");
}

if (
  filters.filterSubjects(subjects, {
    ...filterState,
    showCharacters: false,
  }).length !== projectSekaiActorIds.size
) {
  issues.push("仅显示声优时，作品筛选没有正确作用于声优。");
}

if (
  filters.filterSubjects(subjects, {
    ...filterState,
    workIds,
  }).length !== subjects.length
) {
  issues.push("作品全选没有恢复全部角色和声优。");
}

const chinaOffsetHours = (core.nowInChina().getTime() - Date.now()) / 3600000;
if (chinaOffsetHours < 7.9 || chinaOffsetHours > 8.1) {
  issues.push("东八区时间偏移不正确。");
}

if (issues.length) {
  console.error(issues.join("\n"));
  process.exitCode = 1;
} else {
  const creditCount = data.characters.reduce(
    (total, character) => total + character.voiceCredits.length,
    0
  );
  console.log(
    `OK: ${data.characters.length} characters, ` +
    `${data.voiceActors.length} voice actors, ` +
    `${data.groups.length} groups, ${creditCount} credits.`
  );
}

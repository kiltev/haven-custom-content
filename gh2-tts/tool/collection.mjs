import fs from "node:fs";
import path from "node:path";
import { BUILT_CLASSES_DIRECTORY, CLASSES_DIRECTORY, SAVES_DIRECTORY } from "./config.mjs";
import { collectionSave } from "./saved-object.mjs";

const COLLECTION_NAME = "GH2 Classes";
const JSON_EXTENSION = ".json";

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function classIdsByName() {
  const specs = fs.readdirSync(CLASSES_DIRECTORY).map((file) => readJson(path.join(CLASSES_DIRECTORY, file)));
  return specs.sort((first, second) => first.name.localeCompare(second.name)).map((spec) => spec.id);
}

function builtEnvelope(classId) {
  const saved = readJson(path.join(BUILT_CLASSES_DIRECTORY, `${classId}${JSON_EXTENSION}`));
  const [contentBox] = saved.ObjectStates;
  return contentBox.ContainedObjects[0];
}

const classIds = classIdsByName();
const target = path.join(SAVES_DIRECTORY, `${COLLECTION_NAME}${JSON_EXTENSION}`);
fs.writeFileSync(target, JSON.stringify(collectionSave(COLLECTION_NAME, classIds.map(builtEnvelope)), null, 2));
console.log(`${classIds.length} classes: ${target}`);

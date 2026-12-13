import fs from "node:fs";
import path from "node:path";
import { CLASSES_DIRECTORY, SAVED_OBJECTS_DIRECTORY, SAVED_OBJECT_PREFIX, SAVES_DIRECTORY } from "./config.mjs";
import { collectionSave } from "./saved-object.mjs";

const COLLECTION_NAME = "GH2 Classes";
const JSON_EXTENSION = ".json";

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function classNames() {
  return fs.readdirSync(CLASSES_DIRECTORY).map((file) => readJson(path.join(CLASSES_DIRECTORY, file)).name).sort();
}

function builtEnvelope(className) {
  const saved = readJson(path.join(SAVED_OBJECTS_DIRECTORY, `${SAVED_OBJECT_PREFIX}${className}${JSON_EXTENSION}`));
  const [contentBox] = saved.ObjectStates;
  return contentBox.ContainedObjects[0];
}

function writeCollection(directory, collection) {
  const target = path.join(directory, `${COLLECTION_NAME}${JSON_EXTENSION}`);
  fs.writeFileSync(target, JSON.stringify(collection, null, 2));
  return target;
}

const names = classNames();
const collection = collectionSave(COLLECTION_NAME, names.map(builtEnvelope));
for (const directory of [SAVED_OBJECTS_DIRECTORY, SAVES_DIRECTORY]) console.log(`${names.length} classes: ${writeCollection(directory, collection)}`);

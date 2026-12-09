import { chromium } from "playwright";

const HOST_ORIGIN = "http://localhost:4999";
const RETRY_DELAY_MILLISECONDS = 1500;
const MAX_ATTEMPTS = 40;
const NOT_READY = "not-ready";
const LAUNCH_ARGUMENTS = ["--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests"];

function hostPage(frameUrl) {
  return `<!DOCTYPE html><html><body>
<iframe id="frame" src="${frameUrl}" style="width:1600px;height:1200px"></iframe>
<script>
window.replies = [];
window.ready = false;
window.dataUrlOf = (blob) => new Promise((resolve) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result.split(",")[1]);
  reader.readAsDataURL(blob);
});
window.encodeReply = async (id) => {
  const reply = window.replies.find((candidate) => candidate.requestId === id);
  if (reply.type !== "haven:bundle") return { error: reply };
  return { assets: await Promise.all(reply.assets.map(async (asset) => ({ assetId: asset.assetId, base64: await window.dataUrlOf(asset.blob) }))) };
};
window.encodeBlob = async (id) => {
  const reply = window.replies.find((candidate) => candidate.requestId === id);
  return reply.blob ? { base64: await window.dataUrlOf(reply.blob) } : { error: reply };
};
window.addEventListener("message", (event) => {
  if (event.data && event.data.type === "haven:ready") window.ready = true;
  if (event.data && event.data.requestId !== undefined) window.replies.push(event.data);
});
</script></body></html>`;
}

function frameUrlFor(generatorOrigin, route) {
  return `${generatorOrigin}${route}?embedded=ccc&parent-origin=${encodeURIComponent(HOST_ORIGIN)}`;
}

async function openHost(browser, generatorOrigin, route) {
  const page = await browser.newPage();
  await page.route(`${HOST_ORIGIN}/**`, (routed) =>
    routed.fulfill({ contentType: "text/html", body: hostPage(frameUrlFor(generatorOrigin, route)) }),
  );
  await page.goto(`${HOST_ORIGIN}/`);
  await page.waitForFunction(() => window.ready);
  return page;
}

async function postToFrame(page, generatorOrigin, message) {
  await page.evaluate(
    ([origin, payload]) => document.getElementById("frame").contentWindow.postMessage(payload, origin),
    [generatorOrigin, message],
  );
}

async function awaitReply(page, requestId) {
  const handle = await page.waitForFunction((id) => window.replies.find((reply) => reply.requestId === id), requestId, {
    timeout: 0,
  });
  return handle.jsonValue();
}

async function encodedAssets(page, requestId) {
  return page.evaluate((id) => window.encodeReply(id), requestId);
}

async function requestBundleOnce(page, generatorOrigin, requestId) {
  await postToFrame(page, generatorOrigin, { type: "haven:bundle-request", requestId });
  await awaitReply(page, requestId);
  return encodedAssets(page, requestId);
}

async function requestBundle(page, generatorOrigin) {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const result = await requestBundleOnce(page, generatorOrigin, `bundle-${attempt}`);
    if (result.assets) return result.assets;
    if (result.error.code !== NOT_READY) throw new Error(`bundle failed: ${JSON.stringify(result.error)}`);
    await page.waitForTimeout(RETRY_DELAY_MILLISECONDS);
  }
  throw new Error("generator never became ready");
}

function assetMap(assets) {
  return Object.fromEntries(assets.map((asset) => [asset.assetId, Buffer.from(asset.base64, "base64")]));
}

async function requestState(page, generatorOrigin, requestId) {
  await postToFrame(page, generatorOrigin, { type: "haven:state-request", requestId });
  return (await awaitReply(page, requestId)).matData;
}

async function derivedMatData(page, generatorOrigin) {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const matData = await requestState(page, generatorOrigin, `state-${attempt}`);
    if (matData?.deck?.derivedFromPerks) return matData;
    await page.waitForTimeout(RETRY_DELAY_MILLISECONDS);
  }
  throw new Error("generator never derived the deck");
}

async function renderRoute(browser, generatorOrigin, route, matData, editDerived) {
  const page = await openHost(browser, generatorOrigin, route);
  await postToFrame(page, generatorOrigin, { matData });
  if (editDerived) await postToFrame(page, generatorOrigin, { matData: editDerived(await derivedMatData(page, generatorOrigin)) });
  const assets = await requestBundle(page, generatorOrigin);
  await page.close();
  return assetMap(assets);
}

export async function renderWithGenerator(generatorOrigin, matData, editDerivedDeck) {
  const browser = await chromium.launch({ args: LAUNCH_ARGUMENTS });
  try {
    const sheet = await renderRoute(browser, generatorOrigin, "/sheet", matData);
    const perks = await renderRoute(browser, generatorOrigin, "/perks", matData, editDerivedDeck);
    return { ...sheet, ...perks };
  } finally {
    await browser.close();
  }
}

async function requestFrontOnce(page, generatorOrigin, requestId) {
  await postToFrame(page, generatorOrigin, { type: "haven:front-png-request", requestId, bleed: false });
  await awaitReply(page, requestId);
  return page.evaluate((id) => window.encodeBlob(id), requestId);
}

async function requestFront(page, generatorOrigin) {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const result = await requestFrontOnce(page, generatorOrigin, `front-${attempt}`);
    if (result.base64) return Buffer.from(result.base64, "base64");
    if (result.error.code !== NOT_READY) throw new Error(`mat front failed: ${JSON.stringify(result.error)}`);
    await page.waitForTimeout(RETRY_DELAY_MILLISECONDS);
  }
  throw new Error("generator never became ready");
}

export async function renderMatFront(generatorOrigin, matData) {
  const browser = await chromium.launch({ args: LAUNCH_ARGUMENTS });
  try {
    const page = await openHost(browser, generatorOrigin, "/");
    await postToFrame(page, generatorOrigin, { matData });
    return await requestFront(page, generatorOrigin);
  } finally {
    await browser.close();
  }
}

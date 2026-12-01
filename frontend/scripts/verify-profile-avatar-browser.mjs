import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

const base = new URL(process.env.TEST_BASE_URL || "http://localhost:3101");
assert.ok(["localhost", "127.0.0.1"].includes(base.hostname), "Use only an isolated local app");
const { chromium, firefox } = await import(process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : "playwright");
const browser = process.env.TEST_FIREFOX === "1" ? await firefox.launch() : await chromium.launch({
  ...(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {}),
});
const author = { id: 202, nombre: "Estudiante autor", nombreUsuario: "autor_qa", correo: "autor@example.invalid", institucion: "Demo", programa: "Ingeniería", rol: "ESTUDIANTE", nivelActual: 1, puntaje: 10, avatar: "orbita" };
const observer = { ...author, id: 201, nombre: "Estudiante observador", nombreUsuario: "observador_qa", correo: "observador@example.invalid" };
let avatarVersion = "first";
const bytesByVersion = new Map();
const path = version => version ? `/api/usuarios/${author.id}/avatar?v=${version}` : null;
const authorData = () => ({ ...author, avatarVersion, avatarUrl: path(avatarVersion) });
let newImageRequested;
const requestStarted = new Promise(resolve => { newImageRequested = resolve; });
let releaseNewImage;
const downloadGate = new Promise(resolve => { releaseNewImage = resolve; });
const downloadCounts = new Map();
const errors = [];

async function setup(person, token) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  await context.addInitScript(({ person, token }) => {
    localStorage.setItem("usuario", JSON.stringify(person));
    localStorage.setItem("token", token);
  }, { person, token });
  await context.route("**/*", async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== base.origin) return route.abort();
    const resource = url.pathname;
    if (!resource.startsWith("/api/")) return route.continue();
    if (resource === "/api/me") return route.fulfill({ json: person.id === author.id ? authorData() : person });
    if (resource === "/api/ranking") return route.fulfill({ json: { total: 1, estudiantes: [{ ...authorData(), usuarioId: author.id, posicion: 1 }] } });
    if (resource === `/api/usuarios/${author.id}/publico`) return route.fulfill({ json: authorData() });
    if (resource !== "/api/avatar") return route.fulfill({ status: 404, json: {} });
    assert.equal(request.headers().authorization, `Bearer ${token}`);
    if (request.method() === "PUT") {
      assert.equal(person.id, author.id);
      assert.match(request.headers()["content-type"], /^multipart\/form-data/);
      avatarVersion = "second";
      return route.fulfill({ json: authorData() });
    }
    if (request.method() === "DELETE") {
      assert.equal(person.id, author.id);
      avatarVersion = null;
      return route.fulfill({ json: authorData() });
    }
    const version = url.searchParams.get("v");
    assert.equal(url.searchParams.get("id"), String(author.id));
    const key = `${person.id}:${version}`;
    downloadCounts.set(key, (downloadCounts.get(key) ?? 0) + 1);
    if (person.id === observer.id && version === "second") {
      newImageRequested();
      await downloadGate;
    }
    const body = bytesByVersion.get(version);
    return route.fulfill(body ? { body, contentType: "image/png" } : { status: 404 });
  });
  const page = await context.newPage();
  page.on("pageerror", error => errors.push(error.message));
  return page;
}

try {
  const owner = await setup(author, "qa-author");
  const viewer = await setup(observer, "qa-observer");
  for (const [version, color] of [["first", "tomato"], ["second", "royalblue"]]) {
    const payload = await owner.evaluate(color => {
      const c = document.createElement("canvas");
      c.width = c.height = 24;
      const context = c.getContext("2d");
      context.fillStyle = color;
      context.fillRect(0, 0, 24, 24);
      return c.toDataURL("image/png").split(",")[1];
    }, color);
    bytesByVersion.set(version, Buffer.from(payload, "base64"));
  }
  await viewer.goto(new URL("/estudiante/ranking", base).href);
  const profile = viewer.getByRole("button", { name: `Ver el perfil público de ${author.nombre}` });
  const avatar = profile.locator("img");
  await avatar.waitFor();
  const firstUrl = await avatar.getAttribute("src");
  await profile.click();
  const dialog = viewer.getByRole("dialog");
  await dialog.locator("img").waitFor();
  assert.equal(await dialog.locator("img").getAttribute("src"), firstUrl);

  await owner.goto(new URL("/estudiante/perfil", base).href);
  await owner.locator('input[type="file"]').setInputFiles({ name: "qa.png", mimeType: "image/png", buffer: bytesByVersion.get("second") });
  await owner.getByRole("button", { name: "Subir ahora" }).click();
  await owner.getByText(/Foto de perfil guardada/).waitFor();
  await Promise.race([requestStarted, viewer.waitForTimeout(15_000).then(() => { throw new Error("The other viewer did not request the new photo"); })]);
  assert.equal(await avatar.getAttribute("src"), firstUrl, "Keep the old photo while the new bytes are in flight");
  releaseNewImage();
  await viewer.waitForFunction(first => {
    const image = document.querySelector(".rank-person img");
    return image?.src !== first && image?.naturalWidth > 0;
  }, firstUrl);
  const secondUrl = await avatar.getAttribute("src");
  await dialog.locator(`img[src="${secondUrl}"]`).waitFor();
  assert.equal(downloadCounts.get("201:second"), 1, "Ranking and open profile share one download");

  await owner.getByRole("button", { name: "Quitar foto" }).click();
  await owner.getByText(/Foto eliminada/).waitFor();
  await avatar.waitFor({ state: "detached", timeout: 15_000 });
  await dialog.locator("img").waitFor({ state: "detached", timeout: 15_000 });
  assert.deepEqual(errors, []);
  console.log("PASS: Two independent sessions saw the avatar upload, replacement, and removal without reloads.");
} finally {
  releaseNewImage();
  await browser.close();
}

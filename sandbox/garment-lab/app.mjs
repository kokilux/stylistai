import { analyzeImage, validateFile } from "./analysis.mjs"

const $ = (id) => document.getElementById(id)
const photo = $("photo")
const dropZone = $("drop-zone")
const placeholder = $("drop-placeholder")
const preview = $("preview")
const fileLabel = $("file-label")
const keyInput = $("api-key")
const keyToggle = $("toggle-key")
const analyze = $("analyze")
const stop = $("stop")
const status = $("status")
const empty = $("result-empty")
const result = $("result")

const categoryLabels = {
  tops: "トップス", bottoms: "ボトムス", shoes: "シューズ", outerwear: "アウター",
  dresses: "ワンピース", accessories: "アクセサリー", other: "その他",
}
const seasonLabels = { spring: "春", summer: "夏", autumn: "秋", winter: "冬" }
const occasionLabels = { casual: "カジュアル", office: "オフィス", date: "デート", formal: "フォーマル" }
let selectedFile = null
let objectUrl = null
let controller = null
let busy = false

function setStatus(message, type = "") {
  status.textContent = message
  status.className = `status${type ? ` ${type}` : ""}`
  status.setAttribute("role", type === "error" ? "alert" : "status")
}

function updateButton() {
  analyze.disabled = busy || !selectedFile || !keyInput.value.trim()
  $("button-label").textContent = busy ? "解析しています…" : "画像を解析する"
}

function resetResult() {
  empty.hidden = false
  result.hidden = true
}

function clearSelection() {
  if (objectUrl) URL.revokeObjectURL(objectUrl)
  objectUrl = null
  selectedFile = null
  photo.value = ""
  preview.hidden = true
  preview.removeAttribute("src")
  placeholder.hidden = false
  dropZone.classList.remove("has-image")
  fileLabel.textContent = "まだ画像が選択されていません"
  resetResult()
  updateButton()
}

function selectFile(file) {
  if (busy) return
  try {
    validateFile(file)
  } catch (error) {
    clearSelection()
    setStatus(error.message, "error")
    return
  }
  if (objectUrl) URL.revokeObjectURL(objectUrl)
  selectedFile = file
  objectUrl = URL.createObjectURL(file)
  preview.src = objectUrl
  preview.hidden = false
  placeholder.hidden = true
  dropZone.classList.add("has-image")
  fileLabel.textContent = `${file.name || "選択した画像"} · ${(file.size / 1024 / 1024).toFixed(2)} MB`
  resetResult()
  setStatus(keyInput.value.trim() ? "準備ができました。画像を解析できます。" : "テスト用キーを一時入力してください。")
  updateButton()
}

photo.addEventListener("change", () => {
  if (photo.files?.[0]) selectFile(photo.files[0])
})
preview.addEventListener("error", () => {
  clearSelection()
  setStatus("画像が破損している可能性があります。別の画像を選んでください。", "error")
})
dropZone.addEventListener("dragover", (event) => {
  event.preventDefault()
  if (!busy) dropZone.classList.add("dragover")
})
dropZone.addEventListener("dragleave", () => dropZone.classList.remove("dragover"))
dropZone.addEventListener("drop", (event) => {
  event.preventDefault()
  dropZone.classList.remove("dragover")
  if (!busy && event.dataTransfer?.files?.[0]) selectFile(event.dataTransfer.files[0])
})
keyInput.addEventListener("input", () => {
  if (selectedFile) setStatus(keyInput.value.trim() ? "準備ができました。画像を解析できます。" : "テスト用キーを一時入力してください。")
  updateButton()
})
keyToggle.addEventListener("click", () => {
  const showing = keyInput.type === "password"
  keyInput.type = showing ? "text" : "password"
  keyToggle.textContent = showing ? "隠す" : "表示"
  keyToggle.setAttribute("aria-label", showing ? "APIキーを隠す" : "APIキーを表示")
})

function renderTags(element, values, labels) {
  element.replaceChildren()
  if (!values.length) {
    const muted = document.createElement("span")
    muted.className = "muted-value"
    muted.textContent = "指定なし"
    element.append(muted)
    return
  }
  for (const value of values) {
    const tag = document.createElement("span")
    tag.className = "tag"
    tag.textContent = labels[value]
    element.append(tag)
  }
}

function renderColors(colors) {
  const target = $("colors")
  target.replaceChildren()
  if (!colors.length) {
    const muted = document.createElement("span")
    muted.className = "muted-value"
    muted.textContent = "色の指定なし"
    target.append(muted)
  }
  for (const color of colors) {
    const chip = document.createElement("span")
    chip.className = "color-chip"
    const swatch = document.createElement("span")
    swatch.className = "swatch"
    swatch.style.backgroundColor = color.hex // parseAnalysis only accepts #RRGGBB
    const name = document.createElement("span")
    name.textContent = color.name || "色"
    const hex = document.createElement("span")
    hex.className = "hex"
    hex.textContent = color.hex.toUpperCase()
    chip.append(swatch, name, hex)
    target.append(chip)
  }
}

function showResult(analysis) {
  $("garment-name").textContent = analysis.sub_category || categoryLabels[analysis.category]
  $("garment-category").textContent = categoryLabels[analysis.category]
  $("confidence-number").textContent = `${analysis.ai_confidence}%`
  renderColors(analysis.colors)
  renderTags($("seasons"), analysis.season, seasonLabels)
  renderTags($("occasions"), analysis.occasion_tags, occasionLabels)
  $("json-output").textContent = JSON.stringify(analysis, null, 2)
  empty.hidden = true
  result.hidden = false
}

analyze.addEventListener("click", async () => {
  if (!selectedFile || busy || !keyInput.value.trim()) return
  busy = true
  controller = new AbortController()
  photo.disabled = true
  keyInput.disabled = true
  keyToggle.disabled = true
  stop.hidden = false
  updateButton()
  setStatus("Geminiで画像を解析しています。通常は数秒かかります。")
  let timedOut = false
  const timeout = setTimeout(() => { timedOut = true; controller.abort() }, 30_000)
  try {
    const analysis = await analyzeImage(selectedFile, keyInput.value, { signal: controller.signal })
    showResult(analysis)
    setStatus("解析が完了しました。結果は保存されません。", "success")
  } catch (error) {
    const message = error?.name === "AbortError"
      ? timedOut ? "Geminiへの接続がタイムアウトしました。" : "解析を中止しました。"
      : error instanceof Error ? error.message : "解析に失敗しました。"
    setStatus(message, error?.name === "AbortError" && !timedOut ? "" : "error")
  } finally {
    clearTimeout(timeout)
    controller = null
    busy = false
    photo.disabled = false
    keyInput.disabled = false
    keyToggle.disabled = false
    stop.hidden = true
    updateButton()
  }
})
stop.addEventListener("click", () => controller?.abort())
window.addEventListener("pagehide", () => { if (objectUrl) URL.revokeObjectURL(objectUrl) })

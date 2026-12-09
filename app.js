const $ = (id) => document.getElementById(id);
const deviceTypes = [
  {key:"lamp", label:"Lampu", icon:"fa-lightbulb"},
  {key:"fan", label:"Kipas angin", icon:"fa-fan"},
  {key:"ac", label:"AC", icon:"fa-snowflake"},
  {key:"projector", label:"Proyektor", icon:"fa-display"},
  {key:"tv", label:"TV", icon:"fa-tv"}
];
const DAYS_PER_WEEK = 6;
const MAX_HOURS_PER_DAY = 24;
let energyChart = null;
let lastData = null;
let comfortData = null;
let apiEndpoint = "";

function numberValue(id) {
  const el = $(id);
  if (!el || el.value.trim() === "") return null;
  const value = Number(el.value);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

function getEnergyData() {
  const devices = deviceTypes.map(device => {
    const qty = numberValue(device.key + "Qty") || 0;
    const watt = numberValue(device.key + "Watt");
    const hours = numberValue(device.key + "Hours");
    const invalidDuration = hours !== null && hours > MAX_HOURS_PER_DAY;
    const complete = qty === 0 || (watt !== null && hours !== null && !invalidDuration);
    const kwh = qty > 0 && watt !== null && hours !== null && !invalidDuration ? qty * watt * hours / 1000 : 0;
    return {...device, qty, watt, hours, kwh, complete, invalidDuration};
  });
  const total = devices.reduce((sum, device) => sum + device.kwh, 0);
  return {
    devices,
    total,
    weeklyTotal: total * DAYS_PER_WEEK,
    count: devices.reduce((sum, device) => sum + device.qty, 0),
    complete: devices.every(device => device.complete)
  };
}

function calculateEnergy() {
  lastData = getEnergyData();
  lastData.devices.forEach(device => {
    $(device.key + "Energy").textContent = device.qty > 0 && (!device.complete)
      ? (device.invalidDuration ? "Maks. 24 jam" : "Belum diisi")
      : device.kwh.toFixed(3);
  });
  $("totalEnergy").textContent = lastData.total.toFixed(2);
  $("weeklyEnergy").textContent = lastData.weeklyTotal.toFixed(2);
  $("chartTotal").textContent = lastData.total.toFixed(2) + " kWh";
  const hasCompleteDevice = lastData.devices.some(device => device.qty > 0 && device.complete);
  $("chartEmpty").textContent = lastData.count === 0
    ? "Masukkan data perangkat untuk melihat grafik."
    : "Lengkapi daya dan durasi perangkat untuk melihat grafik.";
  $("chartEmpty").classList.toggle("hidden", hasCompleteDevice);
  $("chartNote").textContent = lastData.complete
    ? "Jumlah × Watt × jam ÷ 1.000."
    : "Grafik hanya menampilkan perangkat dengan input lengkap.";
  updateChart(lastData);
  updateScore();
  renderRecommendations();
}

function updateChart(data) {
  if (!window.Chart) {
    $("chartEmpty").textContent = "Chart.js tidak dapat dimuat. Periksa koneksi internet.";
    $("chartEmpty").classList.remove("hidden");
    return;
  }
  const chartData = {
    labels: data.devices.map(device => device.label),
    datasets: [{
      data: data.devices.map(device => Number(device.kwh.toFixed(4))),
      backgroundColor: ["#159b98", "#65b9b5", "#d1ae6c", "#92000b", "#abd9d6"],
      borderRadius: 7,
      borderSkipped: false,
      maxBarThickness: 42
    }]
  };
  if (energyChart) {
    energyChart.data = chartData;
    energyChart.update();
  } else {
    energyChart = new Chart($("energyChart"), {
      type: "bar",
      data: chartData,
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {display: false},
          tooltip: {callbacks: {label: context => `${context.parsed.y.toFixed(3)} kWh`}}
        },
        scales: {
          x: {grid: {display: false}, ticks: {color: "#89958c", font: {family: "DM Sans", size: 10}}},
          y: {beginAtZero: true, grid: {color: "#eff3ef"}, ticks: {color: "#9aa49d", font: {size: 9}, callback: value => value + " kWh"}}
        }
      }
    });
  }
}

function analyzeComfort() {
  const tempInput = $("temperature").value.trim();
  const measuredTemp = tempInput === "" ? null : Number(tempInput);
  if (measuredTemp !== null && (!Number.isFinite(measuredTemp) || measuredTemp < 10 || measuredTemp > 50)) {
    alert("Masukkan suhu terukur antara 10–50 °C.");
    return;
  }
  const students = numberValue("students");
  if (students === null || students > 200) {
    alert("Masukkan jumlah siswa antara 0–200 orang.");
    return;
  }
  comfortData = {
    temp: measuredTemp,
    temperatureCondition: $("temperatureCondition").value,
    lighting: $("lighting").value,
    airflow: $("airflow").value,
    windows: $("windows").value,
    students
  };
  $("studentCount").textContent = students;
  $("dashStudents").textContent = students + " orang";
  $("dashTemp").textContent = measuredTemp === null
    ? ({variable: "Kadang panas, kadang normal", normal: "Normal (pengamatan)", hot: "Terasa panas (pengamatan)", cool: "Terasa sejuk (pengamatan)"}[comfortData.temperatureCondition])
    : measuredTemp + " °C (diukur)";
  $("dashLight").textContent = ({low: "Kurang terang", adequate: "Normal / cukup terang", bright: "Terlalu terang"})[comfortData.lighting];
  $("dashAirflow").textContent = comfortData.airflow === "good" ? "Bagus" : "Kurang lancar";
  $("dashWindows").textContent = comfortData.windows === "openable" ? "Bisa dibuka" : "Tidak bisa dibuka";
  const notes = [];
  if (comfortData.temperatureCondition === "variable") notes.push("Suhu kadang terasa panas, kadang normal; ini pengamatan, bukan suhu terukur");
  else if (comfortData.temperatureCondition === "hot" || (measuredTemp !== null && measuredTemp > 30)) notes.push("Ruangan terasa panas");
  else if (comfortData.temperatureCondition === "cool" || (measuredTemp !== null && measuredTemp < 23)) notes.push("Ruangan terasa sejuk");
  else notes.push("Kondisi suhu teramati normal");
  if (comfortData.lighting === "adequate") notes.push("pencahayaan normal");
  if (comfortData.lighting === "low") notes.push("pencahayaan kurang");
  if (comfortData.lighting === "bright") notes.push("pencahayaan terasa berlebih");
  notes.push(comfortData.airflow === "good" ? "sirkulasi udara bagus" : "sirkulasi udara perlu diperhatikan");
  $("comfortQuick").textContent = notes.join("; ") + ".";
  updateScore();
  renderRecommendations();
}

function scoreParts() {
  const energy = lastData || getEnergyData();
  const hoursByDevice = energy.devices.filter(device => device.qty > 0 && device.hours !== null);
  const maxDailyEstimate = energy.devices.reduce((sum, device) => {
    return sum + (device.qty > 0 && device.watt !== null ? device.qty * device.watt * 8 / 1000 : 0);
  }, 0);
  let energyScore = !energy.complete || maxDailyEstimate === 0
    ? 50
    : Math.max(25, Math.round(100 - (energy.total / maxDailyEstimate) * 55));
  if (energy.complete && hoursByDevice.some(device => device.hours > 8)) energyScore -= 10;
  energyScore = Math.max(0, Math.min(100, energyScore));

  let comfortScore = 50;
  if (comfortData) {
    comfortScore = 100;
    if (comfortData.temperatureCondition === "variable" || comfortData.temperatureCondition === "hot") comfortScore -= 15;
    if (comfortData.lighting !== "adequate") comfortScore -= 15;
    if (comfortData.airflow !== "good") comfortScore -= 20;
    if (comfortData.students > 35) comfortScore -= 10;
  }

  const devicesWithQty = energy.devices.filter(device => device.qty > 0);
  const knownDeviceInputs = devicesWithQty.filter(device => device.complete).length;
  const completeness = devicesWithQty.length === 0 ? 0 : Math.round(knownDeviceInputs / devicesWithQty.length * 100);
  const total = Math.round(energyScore * 0.5 + comfortScore * 0.3 + completeness * 0.2);
  return {energyScore, comfortScore, completeness, total, maxDailyEstimate, knownDeviceInputs, devicesWithQty};
}

function updateScore() {
  const parts = scoreParts();
  $("efficiencyScore").textContent = parts.total;
  $("bigScore").textContent = parts.total;
  $("energyScorePart").textContent = parts.energyScore + "/100";
  $("comfortScorePart").textContent = parts.comfortScore + "/100";
  $("inputScorePart").textContent = parts.completeness + "/100";
  const level = parts.total >= 85 ? "Sangat efisien" : parts.total >= 70 ? "Cukup efisien" : parts.total >= 50 ? "Perlu ditingkatkan" : "Perlu perhatian";
  $("scoreLevel").textContent = level;
  $("scoreSummary").textContent = level + " · indikatif";
  $("scoreDescription").textContent = "Skor simulasi dari estimasi energi harian, pengamatan kenyamanan, dan kelengkapan data.";
  $("scoreRing").style.background = `conic-gradient(#159b98 ${parts.total * 3.6}deg, #e4eceb 0deg)`;
  const reasons = [];
  if (parts.devicesWithQty.length === 0) reasons.push("Belum ada perangkat aktif.");
  else if (parts.knownDeviceInputs < parts.devicesWithQty.length) reasons.push("Sebagian daya/durasi belum diisi, sehingga estimasi dan skor kelengkapan masih terbatas.");
  else reasons.push(`Durasi terisi untuk seluruh perangkat tersedia; estimasi ${lastData.total.toFixed(2)} kWh/hari.`);
  if (comfortData && comfortData.temperatureCondition === "variable") reasons.push("Suhu kadang panas; optimalkan jendela dan sirkulasi alami.");
  if (lastData && lastData.devices.some(device => device.key === "lamp" && device.qty > 0)) reasons.push("Nyalakan lampu hanya saat diperlukan dan cahaya alami belum cukup.");
  $("scoreReason").textContent = reasons.join(" ");
}

function buildRecommendations(data, comfort) {
  const recs = [];
  if (!data.complete) {
    recs.push(["fa-circle-info", "Lengkapi data energi", "Isi durasi pemakaian harian perangkat yang tersedia agar estimasi harian dan mingguan lebih akurat."]);
  }
  const sorted = [...data.devices].sort((a, b) => b.kwh - a.kwh);
  const highest = sorted[0];
  if (highest && highest.kwh > 0) {
    recs.push(["fa-chart-column", `${highest.label} menyumbang energi terbesar`, `Kontribusinya sekitar ${((highest.kwh / data.total) * 100).toFixed(0)}% dari estimasi harian. Pertimbangkan durasi dan matikan saat tidak digunakan.`]);
  }
  if (data.devices.some(device => device.key === "lamp" && device.qty > 0)) {
    recs.push(["fa-lightbulb", "Gunakan lampu seperlunya", "Matikan lampu saat cahaya alami sudah cukup, dengan tetap menjaga pencahayaan untuk kegiatan belajar."]);
  }
  if (data.devices.some(device => device.key === "tv" && device.qty > 0)) {
    recs.push(["fa-tv", "Matikan TV ketika tidak digunakan", "Nyalakan TV hanya untuk kegiatan belajar yang memerlukannya dan matikan setelah selesai."]);
  }
  if (comfort) {
    if (comfort.windows === "openable") {
      recs.push(["fa-wind", "Manfaatkan jendela", "Buka jendela bila kondisi luar memungkinkan untuk membantu sirkulasi udara alami."]);
    }
    if (comfort.temperatureCondition === "variable" || comfort.temperatureCondition === "hot") {
      recs.push(["fa-temperature-high", "Saat ruangan terasa panas", comfort.airflow === "good"
        ? "Manfaatkan jendela yang bisa dibuka dan pertahankan sirkulasi udara alami. Tidak ada kipas atau AC yang tercatat tersedia."
        : "Periksa jalur sirkulasi dan buka jendela bila kondisi luar memungkinkan. Hindari mengandalkan perangkat pendingin yang tidak tersedia."]);
    }
    if (comfort.lighting === "low") recs.push(["fa-sun", "Optimalkan pencahayaan alami", "Manfaatkan cahaya dari jendela dan pastikan lampu yang tersedia berfungsi."]);
    if (comfort.students > 27) recs.push(["fa-people-group", "Perhatikan kepadatan ruang", "Jumlah siswa saat ini melebihi data awal 27 orang; pastikan ruang gerak dan sirkulasi tetap baik."]);
  }
  recs.push(["fa-power-off", "Optimalkan penggunaan listrik", "Sesuaikan perangkat dengan kegiatan belajar dan lakukan pemeriksaan sebelum kelas ditinggalkan."]);
  return recs.slice(0, 8);
}

function renderRecommendationCards(recommendations) {
  $("recommendationList").innerHTML = recommendations.map(item =>
    `<article class="recommendation"><span class="rec-icon"><i class="fa-solid ${item[0]}"></i></span><div><strong>${escapeHtml(item[1])}</strong><p>${escapeHtml(item[2])}</p></div></article>`
  ).join("");
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[character]));
}

async function renderRecommendations() {
  const data = lastData || getEnergyData();
  const fallback = buildRecommendations(data, comfortData);
  if (!apiEndpoint) {
    $("aiModeLabel").textContent = "Simulasi demo berbasis aturan aktif — bukan AI API";
    renderRecommendationCards(fallback);
    return;
  }
  $("aiModeLabel").textContent = "Menghubungi AI melalui backend…";
  try {
    const response = await fetch(apiEndpoint, {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({energy: data, comfort: comfortData, score: scoreParts()})
    });
    if (!response.ok) throw new Error("HTTP " + response.status);
    const result = await response.json();
    if (!Array.isArray(result.recommendations)) throw new Error("Format respons tidak sesuai");
    const cards = result.recommendations.slice(0, 8).map(item =>
      ["fa-wand-magic-sparkles", item.title || "Rekomendasi AI", item.description || ""]
    );
    renderRecommendationCards(cards);
    $("aiModeLabel").textContent = "AI API terhubung melalui backend";
  } catch (error) {
    renderRecommendationCards(fallback);
    $("aiModeLabel").textContent = "AI API gagal — simulasi demo berbasis aturan digunakan";
    console.warn("AI endpoint error:", error);
  }
}

function init() {
  $("todayLabel").textContent = new Intl.DateTimeFormat("id-ID", {weekday: "long", day: "numeric", month: "long", year: "numeric"}).format(new Date());
  $("calculateBtn").addEventListener("click", calculateEnergy);
  $("comfortBtn").addEventListener("click", analyzeComfort);
  $("analyzeBtn").addEventListener("click", () => {
    calculateEnergy();
    analyzeComfort();
  });
  $("saveApiBtn").addEventListener("click", () => {
    const value = $("apiEndpoint").value.trim();
    if (value && !/^https?:\/\//i.test(value)) {
      alert("Endpoint harus diawali http:// atau https://");
      return;
    }
    apiEndpoint = value;
    $("apiHelp").textContent = apiEndpoint
      ? "Endpoint hanya disimpan selama sesi browser ini. Jangan masukkan API key di sini."
      : "Endpoint kosong; simulasi demo berbasis aturan digunakan.";
    renderRecommendations();
  });
  deviceTypes.forEach(device => {
    [device.key + "Qty", device.key + "Watt", device.key + "Hours"].forEach(id => $(id).addEventListener("input", calculateEnergy));
  });
  ["temperatureCondition", "lighting", "airflow", "windows"].forEach(id => $(id).addEventListener("change", analyzeComfort));
  $("temperature").addEventListener("change", analyzeComfort);
  $("students").addEventListener("change", analyzeComfort);
  $("menuToggle").addEventListener("click", () => $("sidebar").classList.toggle("open"));
  document.querySelectorAll(".nav-link").forEach(link => link.addEventListener("click", () => {
    $("sidebar").classList.remove("open");
    document.querySelectorAll(".nav-link").forEach(item => item.classList.remove("active"));
    link.classList.add("active");
  }));
  calculateEnergy();
  analyzeComfort();
}

document.addEventListener("DOMContentLoaded", init);

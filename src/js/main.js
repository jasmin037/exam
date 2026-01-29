const navItems = document.querySelectorAll(".nav-item");
const views = document.querySelectorAll(".view");
const pageTitle = document.getElementById("page-title");

const countryPicker = document.getElementById("global-country");
const cityPicker = document.getElementById("global-city");
const yearPicker = document.getElementById("global-year");

const flagImg = document.getElementById("selected-country-flag");
const countryNameText = document.getElementById("selected-country-name");
const dashboardFlagImg = document.querySelector(".dashboard-country-flag");

const holidayBox = document.getElementById("holidays-content");
const eventBox = document.getElementById("events-content");
const weatherBox = document.getElementById("weather-content");

const searchBtn = document.getElementById("global-search-btn");
const viewRoutes = {

  "/dashboard": "dashboard",
  "/holidays": "holidays",
  "/events": "events",
  "/weather": "weather",
   "/long-weekends": "long-weekends",
   "/currency":"currency",
  "/sun-times": "sun-times",
  "/plans": "my-plans",
};

function goToView(viewName, updateHistory = true) {
  views.forEach((v) => v.classList.remove("active"));

  const activeView = document.getElementById(`${viewName}-view`);
  if (activeView) activeView.classList.add("active");

  navItems.forEach((n) => n.classList.remove("active"));
  const currentNav = document.querySelector(
    `.nav-item[data-view="${viewName}"]`,
  );

  if (currentNav) {
    currentNav.classList.add("active");
    pageTitle.textContent = currentNav.querySelector("span").textContent;
  }

  if (updateHistory) {
    const path = Object.keys(viewRoutes).find(
      (key) => viewRoutes[key] === viewName,
    );
    if (path) history.pushState({}, "", path);
  }

  if (viewName === "my-plans") refreshPlansList();
}

// nav Slider
navItems.forEach((item) => {
  item.addEventListener("click", (e) => {
    e.preventDefault();
    goToView(item.dataset.view);
  });
});

window.onpopstate = () => {
  goToView(viewRoutes[location.pathname] || "dashboard", false);
};

document.addEventListener("DOMContentLoaded", () => {
  goToView(viewRoutes[location.pathname] || "dashboard", false);
  fetchCountries();
});

// --- Country  ---
async function fetchCountries() {
  try {
    const response = await fetch(
      "https://date.nager.at/api/v3/AvailableCountries",
    );
    const data = await response.json();

    countryPicker.innerHTML = `<option value="">Select Country</option>`;
    data.forEach((item) => {
      const opt = document.createElement("option");
      opt.value = item.countryCode;
      opt.textContent = item.name;
      countryPicker.appendChild(opt);
    });

    countryPicker.value = "EG";
    handleCountryChange();
  } catch (err) {
    console.error("Failed to load countries:", err);
  }
}

countryPicker.addEventListener("change", handleCountryChange);

// --- Dashboard ---
async function handleCountryChange() {
  const code = countryPicker.value;
  if (!code) return;

  const countryName = countryPicker.options[countryPicker.selectedIndex].text;
  countryNameText.textContent = countryName;
  flagImg.src = `https://flagcdn.com/w80/${code.toLowerCase()}.png`;

  await loadMainStats(code);

  try {
    const res = await fetch(`https://restcountries.com/v3.1/alpha/${code}`);
    const [data] = await res.json();

    cityPicker.innerHTML = "";
    if (data.capital?.length) {
      data.capital.forEach((city) => {
        const opt = document.createElement("option");
        opt.value = city;
        opt.textContent = city;
        cityPicker.appendChild(opt);
      });
    }

    if (cityPicker.value) {
      document.querySelector(".selected-city-name").textContent =
        cityPicker.value;

      await getEvents(code, cityPicker.value);
      await getWeather();
      await getSunData();
      await getLongWeekends(countryPicker.value, yearPicker.value);
    }
  } catch (err) {
    console.error("Error fetching city data:", err);
  }
}
async function loadMainStats(code) {
  const res = await fetch(`https://restcountries.com/v3.1/alpha/${code}`);
  const [info] = await res.json();

  dashboardFlagImg.src = info.flags.png;
  document.querySelector(".dashboard-country-title h3").textContent =
    info.name.common;
  document.querySelector(".official-name").textContent = info.name.official;
  document.querySelector(".region").textContent = info.region;

  setDetailValue("Capital", info.capital?.[0]);
  setDetailValue("Population", info.population.toLocaleString());
  setDetailValue("Area", `${info.area.toLocaleString()} km²`);
  setDetailValue("Continent", info.continents?.[0]);
  setDetailValue("Driving Side", info.car.side);
}

function setDetailValue(label, val) {
  document.querySelectorAll(".dashboard-country-detail").forEach((el) => {
    if (el.querySelector(".label").textContent === label) {
      el.querySelector(".value").textContent = val || "N/A";
    }
  });
}

// --- Holiday  ---
searchBtn.onclick = () => {
  if (countryPicker.value && yearPicker.value) {
    getHolidays(countryPicker.value, yearPicker.value);
  }
};

async function getHolidays(code, year) {
  const res = await fetch(
    `https://date.nager.at/api/v3/PublicHolidays/${year}/${code}`,
  );
  const list = await res.json();

  holidayBox.innerHTML = "";
  list.forEach((item) => {
    const d = new Date(item.date);
    holidayBox.innerHTML += `
      <div class="holiday-card">
        <div class="holiday-card-header">
          <div class="holiday-date-box">
            <span class="day">${d.getDate()}</span>
            <span class="month">${d.toLocaleString("en", { month: "short" })}</span>
          </div>
          <button class="save-btn" 
            data-id="h-${item.date}-${code}" 
            data-type="holiday" 
            data-title="${item.localName}" 
            data-date="${item.date}">
            <i class="fa-regular fa-heart"></i>
          </button>
        </div>
        <h3>${item.localName}</h3>
        <p class="holiday-name">${item.name}</p>
      </div>`;
  });
}

// --- Helpers & Weather ---
async function getEvents(countryCode, city) {
  if (!city) return;

  eventBox.innerHTML = `<p>Searching for events in ${city}...</p>`;

  try {
    const apiKey = "VwECw2OiAzxVzIqnwmKJUG41FbeXJk1y";
    const url = `https://app.ticketmaster.com/discovery/v2/events.json?apikey=${apiKey}&keyword=${encodeURIComponent(city)}&countryCode=${countryCode}&size=20`;

    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const data = await res.json();
    const results = data._embedded?.events;

    if (!results || results.length === 0) {
      eventBox.innerHTML = `<p>No events found in ${city}.</p>`;
      return;
    }

    let cardsHTML = "";
    results.forEach((ev) => {
      const img = ev.images?.[0]?.url || "https://via.placeholder.com/400x250";
      const cat = ev.classifications?.[0]?.segment?.name || "Other";
      const date = ev.dates?.start?.localDate || "TBA";
      const place = ev._embedded?.venues?.[0]?.name || "Venue TBD";

      cardsHTML += `
        <div class="event-card">
          <div class="event-card-image">
            <img src="${img}" alt="${ev.name}">
            <span class="event-card-category">${cat}</span>
            <button class="event-card-save" 
                    data-id="e-${ev.id}" 
                    data-type="event" 
                    data-title="${ev.name}" 
                    data-date="${date}">
              <i class="fa-regular fa-heart"></i>
            </button>
          </div>
          <div class="event-card-body">
            <h3>${ev.name}</h3>
            <div class="event-card-info">
              <div><i class="fa-regular fa-calendar"></i> ${date}</div>
              <div><i class="fa-solid fa-location-dot"></i> ${place}, ${city}</div>
            </div>
            <div class="event-card-footer">
              <a href="${ev.url}" target="_blank" class="btn-buy-ticket">Tickets</a>
            </div>
          </div>
        </div>`;
    });

    eventBox.innerHTML = cardsHTML;
  } catch (err) {
    console.error("Fetch error:", err);
    eventBox.innerHTML = `<p>Error fetching events. Please try again later.</p>`;
  }
}
async function getCoords(city, country) {
  const res = await fetch(
    `https://nominatim.openstreetmap.org/search?city=${city}&country=${country}&format=json&limit=1`,
  );
  const data = await res.json();
  return data.length ? { lat: data[0].lat, lon: data[0].lon } : null;
}

async function getWeather() {
  const loc = await getCoords(cityPicker.value, countryPicker.value);
  if (!loc) return;

  const res = await fetch(
    `https://api.open-meteo.com/v1/forecast?latitude=${loc.lat}&longitude=${loc.lon}&current_weather=true`,
  );
  const data = await res.json();

  document.querySelector(".weather-hero-city1").textContent = cityPicker.value;
  document.querySelector(".weather-hero-city").textContent = cityPicker.value;

  document.querySelector(".temp-value").textContent = Math.round(
    data.current_weather.temperature,
  );
}
async function getLongWeekends(countryCode, year) {
  const lwContainer = document.getElementById("lw-content");
  lwContainer.innerHTML = `<p>Loading long weekends...</p>`;

  try {
    const res = await fetch(
      `https://date.nager.at/api/v3/LongWeekend/${year}/${countryCode}`,
    );
    const data = await res.json();

    if (!data.length) {
      lwContainer.innerHTML = "<p>No long weekends found.</p>";
      return;
    }

    lwContainer.innerHTML = "";
    data.forEach((lw, index) => {
      const start = new Date(lw.startDate);
      const end = new Date(lw.endDate);
      const lengthDays = lw.length;

      const needsExtraDays = lw.extraDaysOff ? "warning" : "success";
      const infoText = lw.extraDaysOff
        ? `Requires taking ${lw.extraDaysOff} day(s) off`
        : "No extra days off needed!";

      let daysHTML = "";
      const current = new Date(lw.startDate);
      while (current <= end) {
        const dayClass = [0, 6].includes(current.getDay()) ? "weekend" : "";
        daysHTML += `
          <div class="lw-day ${dayClass}">
            <span class="name">${current.toLocaleString("en-US", { weekday: "short" })}</span>
            <span class="num">${current.getDate()}</span>
          </div>`;
        current.setDate(current.getDate() + 1);
      }

      lwContainer.innerHTML += `
        <div class="lw-card">
          <div class="lw-card-header">
            <span class="lw-badge"><i class="fa-solid fa-calendar-days"></i> ${lengthDays} Days</span>
            <button class="save-btn"
                    data-id="lw-${lw.startDate}-${countryCode}"
                    data-type="longweekend"
                    data-title="Long Weekend"
                    data-date="${lw.startDate} → ${lw.endDate}">
              <i class="fa-regular fa-heart"></i>
            </button>
          </div>
          <h3>Long Weekend #${index + 1}</h3>
          <div class="lw-dates">
            <i class="fa-regular fa-calendar"></i> ${start.toLocaleDateString("en-US", { month: "short", day: "numeric" })} - ${end.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
          </div>
          <div class="lw-info-box ${needsExtraDays}">
            <i class="fa-solid fa-${needsExtraDays === "success" ? "check-circle" : "info-circle"}"></i> ${infoText}
          </div>
          <div class="lw-days-visual">
            ${daysHTML}
          </div>
        </div>`;
    });
  } catch (err) {
    console.error("Error fetching long weekends:", err);
    lwContainer.innerHTML = "<p>Failed to load long weekends.</p>";
  }
}

const rates = {
  USD: 1,
  EGP: 30.90,
  EUR: 0.92,
  GBP: 0.79,
  AED: 3.67,
  SAR: 3.75,
  JPY: 148.50,
  CAD: 1.35,
  INR: 83.10,
};


function convertCurrencyStatic() {
  const amount = parseFloat(document.getElementById("currency-amount").value);
  const from = document.getElementById("currency-from").value;
  const to = document.getElementById("currency-to").value;
  const resultDiv = document.getElementById("currency-result");

  if (!amount || !rates[from] || !rates[to]) {
    resultDiv.innerHTML = `<p>Invalid input or unsupported currency</p>`;
    return;
  }

  const amountInUSD = amount / rates[from];


  const converted = (amountInUSD * rates[to]).toFixed(2);

  const rate = (rates[to] / rates[from]).toFixed(4);
  const today = new Date().toLocaleDateString();

  resultDiv.innerHTML = `
    <div class="conversion-display">
      <div class="conversion-from">
        <span class="amount">${amount.toLocaleString()}</span>
        <span class="currency-code">${from}</span>
      </div>
      <div class="conversion-equals">
        <i class="fa-solid fa-equals"></i>
      </div>
      <div class="conversion-to">
        <span class="amount">${parseFloat(converted).toLocaleString()}</span>
        <span class="currency-code">${to}</span>
      </div>
    </div>
    <div class="exchange-rate-info">
      <p>1 ${from} = ${rate} ${to}</p>
      <small>Last updated: ${today}</small>
    </div>
  `;
}

document.getElementById("convert-btn").addEventListener("click", convertCurrencyStatic);


document.getElementById("swap-currencies-btn").addEventListener("click", () => {
  const fromSelect = document.getElementById("currency-from");
  const toSelect = document.getElementById("currency-to");
  [fromSelect.value, toSelect.value] = [toSelect.value, fromSelect.value];
  convertCurrencyStatic();
});


async function getSunData() {
  const loc = await getCoords(cityPicker.value, countryPicker.value);
  if (!loc) return;

  const today = new Date().toISOString().split("T")[0];
  const res = await fetch(
    `https://api.sunrise-sunset.org/json?lat=${loc.lat}&lng=${loc.lon}&date=${today}&formatted=0`,
  );
  const data = await res.json();

  if (data.status !== "OK") return;

  const times = {
    Dawn: data.results.civil_twilight_begin,
    Sunrise: data.results.sunrise,
    "Solar Noon": data.results.solar_noon,
    Sunset: data.results.sunset,
    Dusk: data.results.civil_twilight_end,
    "Day Length": data.results.day_length,
  };

  document.querySelector(".sun-location h2").innerHTML =
    `<i class="fa-solid fa-location-dot"></i> ${cityPicker.value}`;

  document.querySelectorAll(".sun-time-card").forEach((card) => {
    const label = card.querySelector(".label")?.textContent;
    if (times[label]) {
      card.querySelector(".time").textContent =
        label === "Day Length"
          ? times[label]
          : new Date(times[label]).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            });
    }
  });
}

const STORAGE_KEY = "user_plans";
let currentFilter = "all";

const getStoredPlans = () =>
  JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];

function updatePlansUI() {
  const container = document.getElementById("plans-content");
  if (!container) return;

  const allPlans = getStoredPlans();

  document.getElementById("filter-all-count").textContent = allPlans.length;
  document.getElementById("filter-holiday-count").textContent = allPlans.filter(
    (p) => p.type === "holiday",
  ).length;
  document.getElementById("filter-event-count").textContent = allPlans.filter(
    (p) => p.type === "event",
  ).length;
  document.getElementById("filter-lw-count").textContent = allPlans.filter(
    (p) => p.type === "longweekend",
  ).length;

  const filtered =
    currentFilter === "all"
      ? allPlans
      : allPlans.filter((p) => p.type === currentFilter);

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon"><i class="fa-solid fa-heart-crack"></i></div>
        <h3>No ${currentFilter !== "all" ? currentFilter + "s" : "Plans"} Found</h3>
        <p>Start exploring and save items you like!</p>
        <button class="btn-primary" onclick="navigateTo('dashboard')">
          <i class="fa-solid fa-compass"></i> Start Exploring
        </button>
      </div>`;
    return;
  }

  container.innerHTML = filtered
    .map(
      (plan) => `
    <div class="plan-card" data-id="${plan.id}">
      <div class="plan-card-tag">${plan.type}</div>
      <div class="plan-card-content">
        <h3>${plan.title}</h3>
        <div class="plan-meta">
          <span><i class="fa-regular fa-calendar"></i> ${plan.date}</span>
        </div>
      </div>
      <button class="remove-plan-btn" onclick="removeSinglePlan('${plan.id}')">
        <i class="fa-solid fa-xmark"></i>
      </button>
    </div>
  `,
    )
    .join("");
}

document.querySelectorAll(".plan-filter").forEach((btn) => {
  btn.addEventListener("click", () => {
    document
      .querySelectorAll(".plan-filter")
      .forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");

    currentFilter = btn.dataset.filter;
    updatePlansUI();
  });
});

const clearBtn = document.getElementById("clear-all-plans-btn");
if (clearBtn) {
  clearBtn.addEventListener("click", () => {
    if (confirm("Are you sure you want to clear all saved plans?")) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([]));

      document.querySelectorAll(".save-btn i").forEach((icon) => {
        icon.className = "fa-regular fa-heart";
      });
      updatePlansUI();
    }
  });
}

function removeSinglePlan(id) {
  let plans = getStoredPlans();
  plans = plans.filter((p) => p.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(plans));

  const heartBtn = document.querySelector(`.save-btn[data-id="${id}"]`);
  if (heartBtn) heartBtn.querySelector("i").className = "fa-regular fa-heart";

  updatePlansUI();
}

document.addEventListener("click", (e) => {
  const btn = e.target.closest(".save-btn");
  if (!btn) return;

  const planData = {
    id: btn.dataset.id,
    type: btn.dataset.type,
    title: btn.dataset.title,
    date: btn.dataset.date,
  };

  let plans = getStoredPlans();
  const exists = plans.find((p) => p.id === planData.id);

  if (exists) {
    plans = plans.filter((p) => p.id !== planData.id);
    btn.querySelector("i").className = "fa-regular fa-heart";
  } else {
    plans.push(planData);
    btn.querySelector("i").className = "fa-solid fa-heart";
  }

  localStorage.setItem(STORAGE_KEY, JSON.stringify(plans));
  updatePlansUI();
});

const startExpBtn = document.getElementById("start-exploring-btn");
if (startExpBtn) {
  startExpBtn.onclick = () => goToView("dashboard");
}

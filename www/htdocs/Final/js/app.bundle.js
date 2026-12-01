/* Generated from the included source modules. */
(()=>{
const modules=Object.create(null);
modules["state"]=(()=>{
const d3 = window.d3;
// Charts use only the team-prepared BITRE records; missing counts are never generated or imputed.
const FILES = {
        national: "data/national_road_user_by_year.csv",
        state: "data/state_road_user_by_year.csv",
        firstNations: "data/first_nations_road_user_by_year.csv",
        demographic: "data/national_road_user_age_sex_by_year.csv"
    };
const COLORS = {
        complete: "var(--chart-primary)",
        firstNations: "var(--chart-primary)"
    };
const SERIES_COLORS = ["var(--series-blue)", "var(--series-orange)", "var(--series-green)", "var(--series-purple)",
        "var(--series-sky)", "var(--series-vermilion)", "var(--series-yellow)", "var(--series-grey)"];
const SERIES_DASHES = ["", "7 4", "2 3", "9 3 2 3", "5 2", "1 3", "8 2 2 2", "4 4"];
const SERIES_SYMBOLS = [d3.symbolCircle, d3.symbolSquare, d3.symbolDiamond, d3.symbolTriangle,
        d3.symbolCross, d3.symbolStar, d3.symbolWye, d3.symbolPlus];
const SUPPRESSED_VALUES = new Set([
        "", "na", "n/a", "nan", "null", "suppressed", "s", "np",
        "n.p.", "not available", "-", "\u2014", "\u2013", "..", "..."
    ]);
const data = { national: [], state: [], firstNations: [], demographic: [] };
const filters = { year: "2018", state: "", user: "Pedal cyclist", demographicYear: "" };
const tooltip = document.getElementById("chart-tooltip");
const themeToggle = document.getElementById("theme-toggle");
const themeToggleLabel = document.getElementById("theme-toggle-label");
const numberFormat = new Intl.NumberFormat("en-AU");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const annotationLabels = {
        2012: "Victoria: break in the source series from 2012",
        2017: "New South Wales: break in the source series from June 2017"
    };

    function normalizeHeader(value) {
        return value.toLowerCase().replace(/[^a-z0-9]/g, "");
    }
    function findColumn(columns, candidates) {
        const normalized = new Map(columns.map((column) => [normalizeHeader(column), column]));
        for (const candidate of candidates) {
            const found = normalized.get(normalizeHeader(candidate));
            if (found) return found;
        }
        return null;
    }
    function parseValue(value) {
        if (value === undefined || value === null) return null;
        const text = String(value).trim();
        if (SUPPRESSED_VALUES.has(text.toLowerCase())) return null;
        const numeric = Number(text.replace(/,/g, ""));
        return Number.isFinite(numeric) && numeric >= 0 ? numeric : null;
    }
    function isFlaggedSuppressed(value) {
        return ["1", "true", "yes", "y", "suppressed"].includes(String(value).trim().toLowerCase());
    }
    function canonicalRoadUser(value) {
        const user = String(value).trim();
        const normalized = normalizeHeader(user);
        // Harmonize source groupings so the same road-user filter works across all three files.
        if (["cardriver", "carpassenger", "carunknownposition", "cardriverpassengerorunknownposition"].includes(normalized)) {
            return "Car occupant";
        }
        if ([
            "heavytransportdriver",
            "heavytransportpassenger",
            "heavytransportunknownposition",
            "heavytransportdriverpassengerorunknownposition"
        ].includes(normalized)) {
            return "Heavy transport occupant";
        }
        return user;
    }
    function parseRows(rows, kind) {
        if (!rows.length) return [];
        const columns = rows.columns || Object.keys(rows[0]);
        const yearColumn = findColumn(columns, ["year", "calendar_year", "reporting_year", "financial_year"]);
        const stateColumn = findColumn(columns, ["state", "state_territory", "jurisdiction", "state_or_territory"]);
        const userColumn = findColumn(columns, ["road_user", "road_user_type", "road_user_group", "road_user_category", "user_type", "roaduser"]);
        const valueColumn = findColumn(columns, [
            "injuries", "hospitalisations", "hospitalizations", "hospitalised_injuries",
            "hospitalized_injuries", "hospitalisations_count", "count", "value", "total", "number"
        ]);
        const suppressedColumn = findColumn(columns, ["suppressed", "suppression_flag", "is_suppressed"]);
        const ageColumn = findColumn(columns, ["age_group", "age"]);
        const sexColumn = findColumn(columns, ["sex"]);
        if (kind === "demographic" && (!ageColumn || !sexColumn || !userColumn || !valueColumn)) {
            throw new Error("Demographic data require year, road_user, age_group, sex and injuries columns.");
        }

        if (!yearColumn) {
            throw new Error("Missing a year column (for example: year or reporting_year).");
        }
        if (kind === "state" && !stateColumn) {
            throw new Error("Missing a jurisdiction column (for example: state or state_territory).");
        }
        if (!valueColumn && !userColumn) {
            throw new Error("Could not identify a count column or road-user columns.");
        }

        const metadataColumns = new Set([yearColumn, stateColumn, userColumn, suppressedColumn].filter(Boolean));
        if (valueColumn) metadataColumns.add(valueColumn);
        const wideValueColumns = valueColumn ? [] : columns.filter((column) => !metadataColumns.has(column));
        const output = [];

        rows.forEach((row) => {
            const year = Number(String(row[yearColumn]).trim());
            if (!Number.isInteger(year) || year < 1900 || year > 2200) return;
            const rawValue = valueColumn ? row[valueColumn] : undefined;
            const parsedValue = valueColumn ? parseValue(rawValue) : null;
            const flagged = isFlaggedSuppressed(row[suppressedColumn]);
            const suppressed = flagged || (valueColumn && parsedValue === null);
            const common = {
                year,
                age: ageColumn ? String(row[ageColumn]).trim() : "",
                sex: sexColumn ? String(row[sexColumn]).trim() : "",
                state: stateColumn ? String(row[stateColumn]).trim() : "",
                suppressed,
                value: suppressed ? null : parsedValue
            };

            if (valueColumn) {
                common.user = userColumn ? canonicalRoadUser(row[userColumn]) : "All road users";
                output.push(common);
            } else {
                wideValueColumns.forEach((column) => {
                    const wideValue = parseValue(row[column]);
                    const wideSuppressed = common.suppressed || wideValue === null;
                    output.push({
                        ...common,
                        user: canonicalRoadUser(column),
                        value: wideSuppressed ? null : wideValue,
                        suppressed: wideSuppressed
                    });
                });
            }
        });

        return output.filter((row) => row.user && row.user.toLowerCase() !== "undefined");
    }
    async function loadDataset(kind, path) {
        return parseRows(await d3.csv(path), kind);
    }
    function selectedYear() {
        if (filters.year && filters.year !== "all") return Number(filters.year);
        return data.national.reduce((latest, row) => Math.max(latest, row.year), 0);
    }
    function setStatus(messages) {
        const element = document.getElementById("data-status");
        if (!messages.length) {
            element.hidden = true;
            element.textContent = "";
            return;
        }
        element.hidden = false;
        element.textContent = `Data notice: ${messages.join(" ")}`;
    }
    function updateSelect(select, values, placeholder, currentValue, labelFor = (value) => value) {
        select.replaceChildren(new Option(placeholder, ""));
        values.forEach((value) => select.add(new Option(labelFor(value), value)));
        select.value = values.includes(currentValue) ? currentValue : "";
    }
    function updateFilters() {
        const years = [...new Set([...data.national, ...data.state, ...data.firstNations].map((row) => row.year))]
            .sort((a, b) => a - b)
            .map(String);
        const states = [...new Set(data.state.map((row) => row.state).filter(Boolean))]
            .sort((a, b) => a.localeCompare(b));
        const users = [...new Set([...data.national, ...data.state, ...data.firstNations].map((row) => row.user).filter(Boolean))]
            .sort((a, b) => a.localeCompare(b));

        const yearSelect = document.getElementById("year-filter");
        yearSelect.replaceChildren(new Option("All Years Total (2011\u20132021)", "all"));
        years.filter((year) => Number(year) > 2011).forEach((year) => yearSelect.add(new Option(year, year)));
        yearSelect.value = filters.year === "" ? "all" : filters.year;
        if (!yearSelect.value) yearSelect.value = "all";
        const stateSelect = document.getElementById("state-filter");
        if (stateSelect) updateSelect(stateSelect, states, "All jurisdictions", filters.state, fullStateName);
        updateSelect(document.getElementById("user-filter"), users, "Choose a road-user group", filters.user);
        const demographicYears = [...new Set(data.demographic.map((row) => row.year))].sort((a, b) => a - b).map(String);
        updateSelect(document.getElementById("demographic-year-filter"), demographicYears, "All Years Total (2011\u20132021)", filters.demographicYear);
        const userSelect = document.getElementById("user-filter");
        userSelect.options[0].disabled = true;
        if (!userSelect.value && users.length) userSelect.value = users.includes("Pedal cyclist") ? "Pedal cyclist" : users[0];
        filters.year = document.getElementById("year-filter").value;
        if (stateSelect) filters.state = stateSelect.value;
        filters.user = document.getElementById("user-filter").value;
        filters.demographicYear = document.getElementById("demographic-year-filter").value;
    }
    function rowsForUser(rows) {
        return filters.user ? rows.filter((row) => row.user === filters.user) : rows;
    }
    function summarizeRows(rows, keyFn) {
        // Retain known subtotals, but carry suppression counts through to chart styling and tooltips.
        return d3.rollups(rows, (group) => {
            const known = group.filter((row) => row.value !== null);
            return {
                value: known.length ? d3.sum(known, (row) => row.value) : null,
                suppressedCount: group.filter((row) => row.suppressed || row.value === null).length
            };
        }, keyFn).map(([key, summary]) => ({ key, ...summary }));
    }

    // GenAI-assisted helper: generate reusable texture patterns so chart completeness is not color-only.
    function addChartPatterns(svg, chartName, transparentDots) {
        const ids = {
            partial: `${chartName}-partial-pattern`,
            dots: `${chartName}-dots-pattern`
        };
        const defs = svg.append("defs");
        const partial = defs.append("pattern")
            .attr("id", ids.partial)
            .attr("patternUnits", "userSpaceOnUse")
            .attr("width", 8)
            .attr("height", 8);
        partial.append("rect")
            .attr("width", 8)
            .attr("height", 8)
            .attr("fill", "var(--chart-pattern-background)");
        partial.append("path")
            .attr("d", "M-2,2 l4,-4 M0,8 l8,-8 M6,10 l4,-4")
            .attr("fill", "none")
            .attr("stroke", "var(--chart-pattern-mark)")
            .attr("stroke-width", 1.5);

        const dots = defs.append("pattern")
            .attr("id", ids.dots)
            .attr("patternUnits", "userSpaceOnUse")
            .attr("width", 8)
            .attr("height", 8);
        dots.append("rect")
            .attr("width", 8)
            .attr("height", 8)
            .attr("fill", transparentDots ? "transparent" : "var(--chart-pattern-background)");
        dots.append("circle")
            .attr("cx", 2)
            .attr("cy", 2)
            .attr("r", 1.5)
            .attr("fill", "var(--chart-pattern-mark)");
        dots.append("circle")
            .attr("cx", 6)
            .attr("cy", 6)
            .attr("r", 1.5)
            .attr("fill", "var(--chart-pattern-mark)");
        return ids;
    }
    function revealChart(svg) {
        svg.style("opacity", 0)
            .transition("chart-reveal")
            .duration(reducedMotion.matches ? 0 : 750)
            .style("opacity", 1);
    }
    function setEmptyState(element, message, isEmpty) {
        element.hidden = !isEmpty;
        if (isEmpty) element.textContent = message;
    }
    function showTooltip(event, text) {
        tooltip.textContent = text;
        tooltip.hidden = false;
        const rect = tooltip.getBoundingClientRect();
        const left = Math.min(event.clientX + 12, window.innerWidth - rect.width - 8);
        const top = Math.min(event.clientY + 12, window.innerHeight - rect.height - 8);
        tooltip.style.left = `${Math.max(8, left)}px`;
        tooltip.style.top = `${Math.max(8, top)}px`;
    }
    function hideTooltip() {
        tooltip.hidden = true;
    }
    function setTheme(theme, persist) {
        const dark = theme === "dark";
        document.documentElement.dataset.theme = dark ? "dark" : "light";
        themeToggle.setAttribute("aria-pressed", String(dark));
        themeToggle.setAttribute("aria-label", `Switch to ${dark ? "light" : "dark"} mode`);
        themeToggleLabel.textContent = dark ? "Light mode" : "Dark mode";
        document.querySelector('meta[name="theme-color"]').content = dark ? "#102333" : "#102a43";
        if (!persist) return;
        try {
            window.localStorage.setItem("road-injury-explorer-theme", dark ? "dark" : "light");
        } catch (error) {
            console.warn("Theme changed, but this browser did not allow saving the preference.", error);
        }
    }
    function initializeTheme(onChange) {
        let preference = "";
        try {
            preference = window.localStorage.getItem("road-injury-explorer-theme") || "";
        } catch (error) {
            console.warn("Could not read the saved theme preference; using the system preference.", error);
        }
        if (preference !== "dark" && preference !== "light") {
            preference = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
        }
        setTheme(preference, false);
        themeToggle.addEventListener("click", () => {
            setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark", true);
            onChange();
        });
    }
    function handleChartArrowNavigation(event) {
        const keys = ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"];
        if (!keys.includes(event.key) || !(event.target instanceof Element)) return;
        const current = event.target.closest(".focusable-mark");
        if (!current) return;
        const marks = [...current.ownerSVGElement.querySelectorAll(".focusable-mark")];
        const currentIndex = marks.indexOf(current);
        if (currentIndex < 0 || marks.length < 2) return;
        const forward = event.key === "ArrowRight" || event.key === "ArrowDown";
        const nextIndex = (currentIndex + (forward ? 1 : marks.length - 1)) % marks.length;
        event.preventDefault();
        marks[nextIndex].focus();
    }
    function attachTooltip(selection, labelFn) {
        selection
            .attr("aria-describedby", "chart-tooltip")
            .on("pointerenter", function (event, datum) { showTooltip(event, labelFn(datum)); })
            .on("pointermove", function (event, datum) { showTooltip(event, labelFn(datum)); })
            .on("pointerleave", hideTooltip)
            .on("focus", function (event, datum) {
                const bounds = this.getBoundingClientRect();
                showTooltip({ clientX: bounds.left + bounds.width / 2, clientY: bounds.top }, labelFn(datum));
            })
            .on("blur", hideTooltip);
    }
    function chartWidth(element) {
        const measured = element.getBoundingClientRect().width || element.parentElement?.getBoundingClientRect().width || element.clientWidth;
        return Math.max(320, Math.floor(measured || 0));
    }
    function addAxes(svg, x, y, width, height, margin, yLabel) {
        svg.append("g")
            .attr("class", "axis")
            .attr("transform", `translate(0,${height - margin.bottom})`)
            .call(d3.axisBottom(x).ticks(Math.min(11, Math.max(4, Math.floor(width / 75)))).tickFormat(d3.format("d")));
        svg.append("g")
            .attr("class", "axis")
            .attr("transform", `translate(${margin.left},0)`)
            .call(d3.axisLeft(y).ticks(5).tickFormat((value) => numberFormat.format(value)));
        svg.append("g")
            .attr("class", "grid")
            .attr("transform", `translate(${margin.left},0)`)
            .call(d3.axisLeft(y).ticks(5).tickSize(-(width - margin.left - margin.right)).tickFormat(""))
            .lower();
        svg.append("text")
            .attr("transform", "rotate(-90)")
            .attr("x", -(height / 2))
            .attr("y", 13)
            .attr("text-anchor", "middle")
            .text(yLabel);
    }
    function fullStateName(code) {
        const names = { ACT: "Australian Capital Territory", NSW: "New South Wales", NT: "Northern Territory", QLD: "Queensland", SA: "South Australia", TAS: "Tasmania", VIC: "Victoria", WA: "Western Australia" };
        return names[String(code).trim().toUpperCase()] || code;
    }
    function addColorPattern(svg, id, color, crosshatch) {
        const pattern = svg.append("defs").append("pattern").attr("id", id).attr("patternUnits", "userSpaceOnUse").attr("width", 8).attr("height", 8);
        pattern.append("rect").attr("width", 8).attr("height", 8).attr("fill", color);
        pattern.append("path").attr("d", crosshatch ? "M-2,2 l4,-4 M0,8 l8,-8 M6,10 l4,-4 M-2,6 l4,4 M0,0 l8,8 M6,-2 l4,4" : "M-2,2 l4,-4 M0,8 l8,-8 M6,10 l4,-4")
            .attr("fill", "none").attr("stroke", "var(--pattern-contrast)").attr("stroke-width", 1.5);
        return `url(#${id})`;
    }
    function clearChart(container) {
        [...container.children].forEach((node) => {
            node.classList.add("chart-exit"); node.style.position = "absolute"; node.style.inset = "0"; node.style.pointerEvents = "none";
            d3.select(node).interrupt().transition("chart-exit").duration(reducedMotion.matches ? 0 : 180).style("opacity", 0).remove();
        });
    }
    function animateMarks(selection, targetOpacity = 1) {
        selection.attr("opacity", 0).transition("mark-enter").duration(reducedMotion.matches ? 0 : 750).attr("opacity", targetOpacity);
    }
    function attachSeriesHover(selection) {
    const marks = ".series-line, .series-area, .series-point, .point-value, .trajectory-label, .series-end-label";

    const emphasize = function () {
        const series = this.getAttribute("data-series");

        d3.select(this.ownerSVGElement)
            .selectAll(marks)
            .interrupt("series-focus")
            .transition("series-focus")
            .duration(reducedMotion.matches ? 0 : 180)
            .style("opacity", function () {
                return this.getAttribute("data-series") === series ? 1 : 0;
            })
            .style("pointer-events", function () {
                if (this.getAttribute("data-series") !== series) {
                    return "none";
                }

                if (this.classList.contains("series-line")) {
                    return "stroke";
                }

                if (
                    this.classList.contains("series-area") ||
                    this.classList.contains("series-point")
                ) {
                    return "visiblePainted";
                }

                return "none";
            });
    };

    const restore = function () {
        d3.select(this.ownerSVGElement)
            .selectAll(marks)
            .interrupt("series-focus")
            .transition("series-focus")
            .duration(reducedMotion.matches ? 0 : 220)
            .style("opacity", 1)
            .style("pointer-events", null);
    };

    selection
        .attr("tabindex", 0)
        .attr("role", "img")
        .on("pointerenter.series-hover focus.series-hover", emphasize)
        .on("pointerleave.series-hover blur.series-hover", restore);

    return selection;
}
    function attachBarValueHover(selection) {
        const dimOtherValues = function () {
            const active = this.getAttribute("data-mark");
            d3.select(this.ownerSVGElement).selectAll(".bar-value")
                .interrupt("bar-value-focus")
                .transition("bar-value-focus")
                .duration(reducedMotion.matches ? 0 : 120)
                .style("opacity", function () { return this.getAttribute("data-mark") === active ? 1 : 0; });
        };
        const restoreValues = function () {
            d3.select(this.ownerSVGElement).selectAll(".bar-value")
                .interrupt("bar-value-focus")
                .transition("bar-value-focus")
                .duration(reducedMotion.matches ? 0 : 160)
                .style("opacity", 1);
        };
        selection.on("pointerenter focus", dimOtherValues).on("pointerleave blur", restoreValues);
        return selection;
    }
    function bindFilterListeners(handlers) {
        document.getElementById("year-filter").addEventListener("change", (event) => { filters.year = event.target.value; handlers.onYear(); });
        const stateSelect = document.getElementById("state-filter");
        if (stateSelect) stateSelect.addEventListener("change", (event) => { filters.state = event.target.value; handlers.onState(); });
        document.getElementById("user-filter").addEventListener("change", (event) => { filters.user = event.target.value; handlers.onUser(); });
        document.getElementById("demographic-year-filter").addEventListener("change", (event) => { filters.demographicYear = event.target.value; handlers.onDemographicYear(); });
        document.getElementById("reset-filters").addEventListener("click", () => {
            filters.year = "2012"; filters.state = ""; filters.user = "Pedal cyclist"; filters.demographicYear = "";
            updateFilters(); handlers.onReset();
        });
    }

return {d3,FILES,COLORS,SERIES_COLORS,SERIES_DASHES,SERIES_SYMBOLS,SUPPRESSED_VALUES,data,filters,tooltip,themeToggle,themeToggleLabel,numberFormat,reducedMotion,annotationLabels,normalizeHeader,findColumn,parseValue,isFlaggedSuppressed,canonicalRoadUser,parseRows,loadDataset,selectedYear,setStatus,updateSelect,updateFilters,rowsForUser,summarizeRows,addChartPatterns,revealChart,setEmptyState,showTooltip,hideTooltip,setTheme,initializeTheme,handleChartArrowNavigation,attachTooltip,chartWidth,addAxes,fullStateName,addColorPattern,clearChart,animateMarks,attachSeriesHover,attachBarValueHover,bindFilterListeners};
})();
modules["roadUserCharts"]=(()=>{
const { d3, data, filters, numberFormat, chartWidth, attachTooltip }=modules["state"];

const count = value => value == null ? 'Unknown' : numberFormat.format(value);
const signed = value => value == null ? 'Unknown' : `${value > 0 ? '+' : value < 0 ? '-' : ''}${count(Math.abs(value))}`;
const pct = value => value == null ? 'Unknown' : `${value > 0 ? '+' : ''}${value.toFixed(1)}%`;
function total(rows) {
    return !rows.length || rows.some(r => r.value == null || r.suppressed) ? null : d3.sum(rows, r => r.value);
}
function nationalCount(year, user = '') {
    const rows = data.national.filter(r => r.year === Number(year) && (!user || r.user === user));
    if (!user) {
        const expected = new Set(data.national.map(r => r.user));
        if ([...expected].some(u => !rows.some(r => r.user === u))) return null;
    }
    return total(rows);
}
function endpointGroups() {
    return [...new Set(data.national.map(r => r.user))].map(user => {
        const before = nationalCount(2011, user), after = nationalCount(filters.year, user);
        return { user, before, after, change: before == null || after == null ? null : after - before };
    });
}
function frame(id, height, label) {
    const container = document.getElementById(id);
    container.replaceChildren();
    const width = chartWidth(container);
    const svg = d3.select(container).append('svg').attr('viewBox', `0 0 ${width} ${height}`)
        .attr('role', 'img').attr('aria-label', label).attr('class', 'story-svg');
    svg.append('title').text(label);
    return { svg, width, height };
}
function horizontalAxis(svg, x, y, width, margin, title) {
    svg.append('g').attr('class', 'grid').attr('transform', `translate(0,${margin.top})`)
        .call(d3.axisTop(x).ticks(Math.max(3, Math.floor(width / 140))).tickSize(-(y - margin.top)).tickFormat(''))
        .call(g => g.select('.domain').remove());
    svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${y})`)
        .call(d3.axisBottom(x).ticks(Math.max(3, Math.floor(width / 140))).tickFormat(d3.format('~s')));
    svg.append('text').attr('class', 'story-axis-label').attr('x', (margin.left + width - margin.right) / 2)
        .attr('y', y + 43).attr('text-anchor', 'middle').text(title);
}
function marks(selection, label) {
    selection.attr('tabindex', 0).attr('class', 'focusable-mark story-mark').attr('role', 'img')
        .attr('aria-label', label).attr('aria-keyshortcuts', 'ArrowUp ArrowDown ArrowLeft ArrowRight');
    attachTooltip(selection, label);
}
function renderRoadUserBars() {
    const years = [...new Set(data.national.map(r => r.year))].sort((a, b) => a - b);
    const rows = years.map(year => ({ year, value: nationalCount(year, 'Pedal cyclist') }));
    const known = rows.filter(r => r.value != null);
    const { svg, width, height } = frame('cyclist-growth-chart', 370, 'Annual recorded pedal cyclist hospitalisations, 2011 to 2021');
    if (!known.length) { document.getElementById('growth-insight').textContent = 'Cyclist records are unavailable.'; return; }
    const margin = { top: 32, right: 16, bottom: 65, left: 60 };
    const x = d3.scaleBand().domain(years).range([margin.left, width - margin.right]).padding(0.25);
    const y = d3.scaleLinear().domain([0, d3.max(known, r => r.value) * 1.16]).nice().range([height - margin.bottom, margin.top]);
    svg.append('g').attr('class', 'grid').attr('transform', `translate(${margin.left},0)`)
        .call(d3.axisLeft(y).ticks(4).tickSize(-(width - margin.left - margin.right)).tickFormat(''))
        .call(g => g.select('.domain').remove());
    svg.append('g').attr('class', 'axis').attr('transform', `translate(${margin.left},0)`)
        .call(d3.axisLeft(y).ticks(4).tickFormat(d3.format('~s')));
    svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${height - margin.bottom})`)
        .call(d3.axisBottom(x).tickValues(width < 520 ? years.filter((_, i) => i % 2 === 0) : years).tickSizeOuter(0));
    const bars = svg.selectAll('rect.annual').data(known).join('rect')
        .attr('x', r => x(r.year)).attr('y', r => y(r.value)).attr('width', x.bandwidth())
        .attr('height', r => height - margin.bottom - y(r.value)).attr('rx', 3)
        .attr('fill', r => r.year === Number(filters.year) ? 'var(--chart-secondary)' : 'var(--chart-primary)');
    marks(bars, r => `${r.year}: ${count(r.value)} recorded cyclist hospitalisations${r.year === Number(filters.year) ? '; selected comparison year' : ''}`);
    svg.selectAll('text.annual-count').data(known.filter(r => width >= 650 || r.year === 2011 || r.year === Number(filters.year))).join('text')
        .attr('class', 'story-value annual-count').attr('x', r => x(r.year) + x.bandwidth() / 2)
        .attr('y', r => y(r.value) - 9).attr('text-anchor', 'middle').text(r => count(r.value));
    svg.append('text').attr('class', 'story-axis-label').attr('x', margin.left).attr('y', 17).text('Recorded hospitalisations');
    const start = nationalCount(2011, 'Pedal cyclist'), end = nationalCount(filters.year, 'Pedal cyclist');
    document.getElementById('growth-insight').textContent = start != null && end != null
        ? `Cyclist hospitalisations changed from ${count(start)} in 2011 to ${count(end)} in ${filters.year} (${start > 0 ? pct((end - start) / start * 100) : 'percentage unavailable'}). Changes in cycling participation and reporting may also affect counts.`
        : 'Complete cyclist endpoint records are unavailable for this comparison.';
    document.getElementById('growth-period').textContent = `2011 to ${filters.year}`;
}

function updateSummary() {
    const start = nationalCount(2011, 'Pedal cyclist'), end = nationalCount(filters.year, 'Pedal cyclist');
    const allStart = nationalCount(2011), allEnd = nationalCount(filters.year);
    const delta = start == null || end == null ? null : end - start;
    const net = allStart == null || allEnd == null ? null : allEnd - allStart;
    document.getElementById('priority-change').textContent = signed(delta);
    document.getElementById('priority-share').textContent = delta != null && net > 0 ? `${(delta / net * 100).toFixed(1)}%` : 'N/A';
    document.getElementById('priority-period').textContent = `2011 to ${filters.year}`;
    document.getElementById('priority-net').textContent = `National net change: ${signed(net)} cases. The share includes increases and decreases across groups.`;
    const known = endpointGroups().filter(r => r.change != null).sort((a,b) => b.change - a.change);
    const cyclist = known.find(r => r.user === 'Pedal cyclist');
    document.getElementById('priority-insight').textContent = cyclist && known.length
        ? `In this comparison, ${known[0].user.toLowerCase()} has the largest recorded increase (${signed(known[0].change)} cases). Cyclists account for ${signed(cyclist.change)} cases${net > 0 ? `, or ${(cyclist.change / net * 100).toFixed(1)}% of the national net increase` : '; a contribution share is not meaningful because the national net change is not positive'}.`
        : 'Complete endpoint records are unavailable. Unknown values are not replaced with zero.';
}

return {count,signed,pct,total,nationalCount,endpointGroups,frame,horizontalAxis,marks,renderRoadUserBars,updateSummary};
})();
modules["nationalChart"]=(()=>{
const { d3, filters, attachTooltip }=modules["state"];
const { endpointGroups, frame, horizontalAxis, marks, signed, count }=modules["roadUserCharts"];

let view = 'change';
function setPriorityView(next) { view = next === 'endpoints' ? 'endpoints' : 'change'; renderNationalTrend(); }
function renderNationalTrend() {
    const all = endpointGroups();
    const rows = all.filter(r => r.change != null).sort((a,b) => b.change - a.change);
    const { svg, width, height } = frame('national-chart', Math.max(380, rows.length * 46 + 90),
        view === 'change' ? `Change in hospitalisations by road user, 2011 to ${filters.year}` : `Road-user hospitalisations in 2011 and ${filters.year}`);
    document.querySelectorAll('[data-priority-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.priorityView === view)));
    const missing = all.length - rows.length;
    document.getElementById('priority-chart-note').textContent = `${view === 'change' ? 'Bar length shows absolute change since 2011. Orange highlights cyclists; other groups are blue.' : `Open circles show 2011; filled circles show ${filters.year}. Orange highlights cyclists. Connecting segments compare endpoints, not annual trends.`}${missing ? ` ${missing} group(s) have unknown endpoints and are omitted.` : ''}`;
    if (!rows.length) return;
    const margin = { top: 20, right: view === 'change' ? 75 : 48, bottom: 65, left: width < 550 ? 126 : 190 };
    const y = d3.scaleBand().domain(rows.map(r => r.user)).range([margin.top, height - margin.bottom]).padding(0.36);
    const low = view === 'change' ? Math.min(0, d3.min(rows,r=>r.change)) : 0;
    const high = view === 'change' ? Math.max(0,d3.max(rows,r=>r.change)) : d3.max(rows,r=>Math.max(r.before,r.after));
    const x = d3.scaleLinear().domain(low === high ? [-1,1] : [low * 1.12, high * 1.14]).nice().range([margin.left, width - margin.right]);
    horizontalAxis(svg, x, height - margin.bottom, width, margin, view === 'change' ? 'Change in recorded hospitalisations' : 'Recorded hospitalisations');
    const short = u => u.replace('Heavy transport occupant','Heavy transport').replace('Pick-up truck or van occupant','Pick-up / van').replace('Car occupant','Car occupants').replace('Bus occupant','Bus occupants');
    svg.append('g').attr('class','axis').attr('transform',`translate(${margin.left - 10},0)`)
        .call(d3.axisLeft(y).tickSize(0).tickFormat(short)).call(g=>g.select('.domain').remove());
    const color = r => r.user === 'Pedal cyclist' ? 'var(--chart-secondary)' : 'var(--chart-primary)';
    const label = r => `${r.user}: ${count(r.before)} in 2011; ${count(r.after)} in ${filters.year}; change ${signed(r.change)} hospitalisations`;
    if (view === 'change') {
        svg.append('line').attr('x1',x(0)).attr('x2',x(0)).attr('y1',margin.top).attr('y2',height-margin.bottom).attr('stroke','var(--chart-text)');
        const bars = svg.selectAll('rect.change').data(rows).join('rect')
            .attr('x',r=>x(Math.min(0,r.change))).attr('y',r=>y(r.user)).attr('width',r=>Math.abs(x(r.change)-x(0)))
            .attr('height',y.bandwidth()).attr('fill',color).attr('rx',3);
        marks(bars,label);
        svg.selectAll('text.value').data(rows).join('text').attr('class','story-value')
            .attr('x',r=>r.change<0?x(0)+6:x(r.change)+6).attr('y',r=>y(r.user)+y.bandwidth()/2+4)
            .attr('text-anchor','start').text(r=>signed(r.change));
    } else {
        svg.selectAll('line.endpoint').data(rows).join('line').attr('x1',r=>x(r.before)).attr('x2',r=>x(r.after))
            .attr('y1',r=>y(r.user)+y.bandwidth()/2).attr('y2',r=>y(r.user)+y.bandwidth()/2).attr('stroke',color).attr('stroke-width',3);
        const before = svg.selectAll('circle.before').data(rows).join('circle').attr('cx',r=>x(r.before)).attr('cy',r=>y(r.user)+y.bandwidth()/2)
            .attr('r',6).attr('fill','var(--surface)').attr('stroke',color).attr('stroke-width',2);
        const after = svg.selectAll('circle.after').data(rows).join('circle').attr('cx',r=>x(r.after)).attr('cy',r=>y(r.user)+y.bandwidth()/2)
            .attr('r',6).attr('fill',color).attr('stroke','var(--surface)').attr('stroke-width',1);
        marks(before,r=>`${label(r)}; 2011 point`); marks(after,r=>`${label(r)}; ${filters.year} point`);
        // Native SVG titles also expose exact endpoints without depending on hover.
        before.append('title').text(r=>`2011: ${count(r.before)}`); after.append('title').text(r=>`${filters.year}: ${count(r.after)}`);
    }
}

return {setPriorityView,renderNationalTrend};
})();
modules["demographicsCharts"]=(()=>{
const { d3, data, filters, SERIES_COLORS }=modules["state"];
const { total, frame, marks, count }=modules["roadUserCharts"];

const AGES = ['0-7','8-16','17-25','26-39','40-64','65-74','75+'];
let view = 'stages';
function setAgeView(next) { view = next === 'published' ? 'published' : 'stages'; renderDemographics(); }
function ageCount(year, ages) {
    const rows = data.demographic.filter(r => r.user === 'Pedal cyclist' && r.year === Number(year) && ages.includes(r.age));
    // Both published binary categories must be present in every age band. Include any other recorded categories too.
    if (ages.some(age => ['Male','Female'].some(sex => !rows.some(r => r.age === age && r.sex === sex)))) return null;
    return total(rows);
}
function renderDemographics() {
    const year = filters.demographicYear;
    const groups = view === 'published' ? AGES.map(age => ({label:age, ages:[age]})) : [
        {label:'Younger: 0-25', ages:AGES.slice(0,3)},
        {label:'Adults: 26-64', ages:AGES.slice(3,5)},
        {label:'Older: 65+', ages:AGES.slice(5)}
    ];
    const rows = groups.map((group,i) => ({...group,value:ageCount(year,group.ages),color:SERIES_COLORS[i]}));
    const complete = rows.every(row => row.value != null);
    const sum = complete ? d3.sum(rows,row => row.value) : null;
    const {svg,width} = frame('age-comparison-chart',390,`Cyclist hospitalisation shares by age in ${year}. All recorded sex categories combined.`);
    document.querySelectorAll('[data-age-view]').forEach(button => button.setAttribute('aria-pressed',String(button.dataset.ageView === view)));
    document.getElementById('age-donut-year').textContent = year;
    const radius = Math.min(170,width * .41);
    const center = svg.append('g').attr('transform',`translate(${width/2},195)`);
    const valueText = center.append('text').attr('class','donut-center-value').attr('text-anchor','middle').attr('y',-5);
    const labelText = center.append('text').attr('class','donut-center-label').attr('text-anchor','middle').attr('y',23);
    const yearText = center.append('text').attr('class','donut-center-year').attr('text-anchor','middle').attr('y',45);
    const reset = () => {valueText.text(count(sum));labelText.text('recorded cases');yearText.text(year);};
    reset();
    const legend = d3.select('#age-donut-legend');legend.selectAll('*').remove();
    if (!complete || sum <= 0) {
        center.insert('circle',':first-child').attr('r',radius*.79).attr('fill','none').attr('stroke','var(--line)').attr('stroke-width',radius*.35);
        labelText.text(complete ? 'No recorded cases' : 'Incomplete age data');
        document.getElementById('age-insight').textContent = 'Complete age-group shares cannot be calculated for this year. Unknown counts are not replaced with zero.';
    }
    const pie = d3.pie().sort(null).value(row => row.value);
    const arc = d3.arc().innerRadius(radius*.62).outerRadius(radius).cornerRadius(3).padAngle(.017);
    let slices;
    const emphasize = row => {
        if (!complete || sum <= 0) return;
        slices.attr('opacity',slice => slice.data.label === row.label ? 1 : .34);
        legend.selectAll('button').attr('data-active',item => String(item.label === row.label));
        valueText.text(count(row.value));labelText.text(`${(row.value/sum*100).toFixed(1)}% of cases`);
        yearText.text(row.label);
    };
    const restore = () => {if(slices)slices.attr('opacity',1);legend.selectAll('button').attr('data-active','false');reset();};
    if (complete && sum > 0) {
        const arcs=pie(rows);
        slices = center.append('g').selectAll('path').data(arcs).join('path').attr('d',arc)
            .attr('fill',slice => slice.data.color).attr('stroke','var(--surface)').attr('stroke-width',2);
        marks(slices,slice => `${slice.data.label}, ${year}: ${count(slice.data.value)} hospitalisations; ${(slice.data.value/sum*100).toFixed(1)}% of classified cases`);
        slices.attr('class','focusable-mark story-mark age-donut-slice')
            .on('pointerenter.donut focus.donut',(_,slice)=>emphasize(slice.data))
            .on('pointerleave.donut blur.donut',restore);
        const labelArc=d3.arc().innerRadius(radius*.81).outerRadius(radius*.81);
        center.append('g').selectAll('text').data(arcs.filter(slice=>slice.endAngle-slice.startAngle>.26)).join('text')
            .attr('class','donut-slice-share').attr('transform',slice=>`translate(${labelArc.centroid(slice)})`)
            .attr('text-anchor','middle').attr('dominant-baseline','middle').attr('pointer-events','none')
            .text(slice=>`${(slice.data.value/sum*100).toFixed(1)}%`);
        const younger=ageCount(year,AGES.slice(0,3)),adults=ageCount(year,AGES.slice(3,5)),older=ageCount(year,AGES.slice(5));
        document.getElementById('age-insight').textContent = `In ${year}, younger cyclists (0-25) accounted for ${(younger/sum*100).toFixed(1)}% of recorded cases, adults (26-64) for ${(adults/sum*100).toFixed(1)}%, and older cyclists (65+) for ${(older/sum*100).toFixed(1)}%. These are shares of hospitalisations, not age-specific crash risk.`;
    }
    const items=legend.selectAll('button').data(rows).join('button').attr('type','button').attr('class','donut-legend-item')
        .attr('aria-label',row=>`${row.label}: ${count(row.value)} cases${complete&&sum>0?`; ${(row.value/sum*100).toFixed(1)}%`:''}`)
        .on('pointerenter focus',(_,row)=>emphasize(row)).on('pointerleave blur',restore);
    items.append('span').attr('class','donut-legend-swatch').style('background',row=>row.color).attr('aria-hidden','true');
    const descriptions=items.append('span').attr('class','donut-legend-description');
    descriptions.append('span').attr('class','donut-legend-label').text(row=>row.label);
    descriptions.append('span').attr('class','donut-legend-count').text(row=>`${count(row.value)} cases`);
    items.append('span').attr('class','donut-legend-percent').text(row=>complete&&sum>0?`${(row.value/sum*100).toFixed(1)}%`:'Unknown');
    document.getElementById('age-problem').textContent = `Age groups cover different numbers of ages. In ${year}, ages 40-64 recorded ${count(ageCount(year,['40-64']))} cases. Planning should include middle-aged adults as well as younger and older riders.`;
}

return {setAgeView,ageCount,renderDemographics};
})();
modules["supplementaryCharts"]=(()=>{
const { d3, data, attachTooltip, chartWidth, hideTooltip }=modules["state"];
const { total, count, frame, marks }=modules["roadUserCharts"];

const CASES=[{code:'Vic',name:'Victoria',color:'var(--chart-secondary)'},{code:'NSW',name:'New South Wales',color:'var(--chart-primary)'}];
let selectedYear='2021',focus='',mapSequence=0,boundaryPromise;
const codeFor=value=>({VIC:'Vic',VICTORIA:'Vic',NSW:'NSW','NEW SOUTH WALES':'NSW',QLD:'Qld',QUEENSLAND:'Qld',WA:'WA','WESTERN AUSTRALIA':'WA',SA:'SA','SOUTH AUSTRALIA':'SA',NT:'NT','NORTHERN TERRITORY':'NT',ACT:'ACT','AUSTRALIAN CAPITAL TERRITORY':'ACT',TAS:'Tas',TASMANIA:'Tas'})[String(value).trim().toUpperCase()]||value;
function stateCount(year,code) {
    return total(data.state.filter(row=>row.user==='Pedal cyclist'&&row.year===Number(year)&&codeFor(row.state)===code));
}
function chooseState(code) {focus=code;hideTooltip();renderRoadUserComposition();}
function controls() {
    const select=document.getElementById('state-year-filter');
    const years=[...new Set(data.state.filter(row=>row.user==='Pedal cyclist').map(row=>row.year))].sort((a,b)=>a-b);
    if(!select.dataset.ready) {
        select.replaceChildren(...years.map(year=>new Option(String(year),String(year))));
        if(!years.includes(Number(selectedYear)))selectedYear=String(years.at(-1)||'');
        select.value=selectedYear;
        select.addEventListener('change',()=>{selectedYear=select.value;hideTooltip();renderRoadUserComposition();});
        document.getElementById('state-focus-filter').addEventListener('change',event=>chooseState(event.target.value));
        select.dataset.ready='true';
    }
    select.value=selectedYear;document.getElementById('state-focus-filter').value=focus;
}
function summary() {
    const vic=stateCount(selectedYear,'Vic'),nsw=stateCount(selectedYear,'NSW');
    document.getElementById('vic-count').textContent=count(vic);
    document.getElementById('nsw-count').textContent=count(nsw);
    document.getElementById('state-combined-count').textContent=vic==null||nsw==null?'Unknown':count(vic+nsw);
    document.querySelectorAll('[data-state-year]').forEach(node=>node.textContent=selectedYear);
    const missing=data.state.filter(row=>row.user==='Pedal cyclist'&&['Vic','NSW'].includes(codeFor(row.state))&&(row.value==null||row.suppressed)).length;
    document.getElementById('supplementary-data-status').textContent=`Case studies are fixed using the highest 2021 cyclist counts; the year filter explores their recorded history. ${missing?`${missing} unknown record(s) in the two-state cyclist series are not plotted as zero.`:'The supplied two-state cyclist series has complete recorded counts.'}`;
    document.getElementById('state-pattern').textContent=`In ${selectedYear}, Victoria recorded ${count(vic)} cyclist hospitalisations and NSW recorded ${count(nsw)}. Their combined count was ${vic==null||nsw==null?'unknown':count(vic+nsw)}. Both states also have the largest cumulative cyclist totals in the supplied 2011-2021 records.`;
    const name=CASES.find(item=>item.code===focus)?.name;
    document.getElementById('state-investigation-title').textContent=name?`${name}: what should be investigated next?`:'What should be investigated next?';
    document.getElementById('state-investigation-copy').textContent=name
        ? `For ${name}, compare crash-location records, cycling volumes and infrastructure conditions before choosing a pilot site. The residence-based count does not locate the crashes.`
        : 'Select Victoria or NSW on the map to focus the investigation. Compare crash locations, cycling volumes and infrastructure conditions before choosing a pilot site.';
}
function normalizedGeometry(collection) {
    // GeoJSON and D3 use different polygon winding conventions. Keep small areas inside the boundary.
    const polygons=collection.features.map(feature=>{
        const geometry=JSON.parse(JSON.stringify(feature.geometry));
        const pieces=geometry.type==='Polygon'?[geometry.coordinates]:geometry.coordinates;
        for(const rings of pieces)if(d3.geoArea({type:'Polygon',coordinates:rings})>2*Math.PI)for(const ring of rings)ring.reverse();
        return {...feature,geometry};
    });
    return {type:'FeatureCollection',features:polygons};
}
function renderMap() {
    const sequence=++mapSequence;
    const container=document.getElementById('jurisdiction-map-chart');container.replaceChildren();
    const draw=collection=>{
        if(sequence!==mapSequence)return;
        const geo=normalizedGeometry(collection),width=chartWidth(container),height=350;
        const svg=d3.select(container).append('svg').attr('viewBox',`0 0 ${width} ${height}`).attr('class','story-svg')
            .attr('role','group').attr('aria-label',`Australia map. Victoria and NSW are the focus states; counts refer to ${selectedYear} residents.`);
        const projection=d3.geoMercator().fitExtent([[18,12],[width-18,height-12]],geo),path=d3.geoPath(projection);
        const fill=feature=>CASES.find(item=>item.code===feature.properties.code)?.color||'var(--state-context)';
        const label=feature=>`${feature.properties.name}: ${count(stateCount(selectedYear,feature.properties.code))} recorded cyclist hospitalisations in ${selectedYear}, by usual residence${CASES.some(item=>item.code===feature.properties.code)?'; select to focus':''}`;
        const regions=svg.selectAll('path').data(geo.features).join('path').attr('class','australia-jurisdiction')
            .attr('data-jurisdiction',feature=>feature.properties.code).attr('d',path).attr('fill',fill)
            .attr('stroke',feature=>feature.properties.code===focus?'var(--ink)':'var(--surface)')
            .attr('stroke-width',feature=>feature.properties.code===focus?3:1.2).attr('vector-effect','non-scaling-stroke')
            .attr('opacity',feature=>!focus||feature.properties.code===focus||!CASES.some(item=>item.code===feature.properties.code)?1:.48)
            .attr('aria-label',label).attr('role',feature=>CASES.some(item=>item.code===feature.properties.code)?'button':'img')
            .attr('tabindex',feature=>CASES.some(item=>item.code===feature.properties.code)?0:-1)
            .on('click',(_,feature)=>{if(CASES.some(item=>item.code===feature.properties.code))chooseState(feature.properties.code);})
            .on('keydown',(event,feature)=>{if(['Enter',' '].includes(event.key)&&CASES.some(item=>item.code===feature.properties.code)){event.preventDefault();chooseState(feature.properties.code);}});
        attachTooltip(regions,label);
        const points={WA:[121,-25],NT:[133,-20],SA:[135,-31],Qld:[146,-21],NSW:[147,-33],Vic:[144,-37],Tas:[146,-42],ACT:[149,-35.5]};
        svg.append('g').selectAll('text').data(geo.features).join('text').attr('class','state-map-label')
            .attr('x',feature=>projection(points[feature.properties.code])[0]).attr('y',feature=>projection(points[feature.properties.code])[1])
            .attr('text-anchor','middle').attr('dominant-baseline','middle').attr('pointer-events','none').text(feature=>feature.properties.code);
    };
    if(window.ROAD_STORY_MAP){draw(window.ROAD_STORY_MAP);return;}
    boundaryPromise ||= d3.json('maps/australia_jurisdictions.geojson');
    boundaryPromise.then(draw).catch(()=>{if(sequence===mapSequence)container.textContent='Map boundaries are unavailable. The annual chart and recorded counts remain available.';});
}
function renderAnnualBars() {
    const years=[...new Set(data.state.filter(row=>row.user==='Pedal cyclist').map(row=>row.year))].sort((a,b)=>a-b);
    const rows=years.flatMap(year=>CASES.map(item=>({...item,year,value:stateCount(year,item.code)})));
    const {svg,width,height}=frame('jurisdiction-user-bars-chart',350,'Annual cyclist hospitalisations among Victoria and NSW residents, 2011 to 2021');
    const margin={top:32,right:16,bottom:67,left:49};
    const x=d3.scaleBand().domain(years).range([margin.left,width-margin.right]).padding(.22);
    const inner=d3.scaleBand().domain(CASES.map(item=>item.code)).range([0,x.bandwidth()]).padding(.1);
    const known=rows.filter(row=>row.value!=null);
    const y=d3.scaleLinear().domain([0,(d3.max(known,row=>row.value)||1)*1.15]).nice().range([height-margin.bottom,margin.top]);
    svg.append('g').attr('class','grid').attr('transform',`translate(${margin.left},0)`)
        .call(d3.axisLeft(y).ticks(4).tickSize(-(width-margin.left-margin.right)).tickFormat('')).call(g=>g.select('.domain').remove());
    svg.append('g').attr('class','axis').attr('transform',`translate(${margin.left},0)`)
        .call(d3.axisLeft(y).ticks(4).tickFormat(d3.format('~s')));
    svg.append('g').attr('class','axis').attr('transform',`translate(0,${height-margin.bottom})`)
        .call(d3.axisBottom(x).tickValues(width<560?years.filter((_,i)=>i%2===0):years).tickSizeOuter(0));
    const bars=svg.selectAll('rect').data(known).join('rect').attr('x',row=>x(row.year)+inner(row.code))
        .attr('y',row=>y(row.value)).attr('width',inner.bandwidth()).attr('height',row=>height-margin.bottom-y(row.value))
        .attr('fill',row=>row.color).attr('rx',2).attr('opacity',row=>!focus||row.code===focus?1:.32);
    marks(bars,row=>`${row.name}, ${row.year}: ${count(row.value)} cyclist hospitalisations by usual residence`);
    bars.attr('role','button').attr('data-state',row=>row.code).attr('data-year',row=>row.year)
        .on('click',(_,row)=>chooseState(row.code)).on('keydown',(event,row)=>{if(['Enter',' '].includes(event.key)){event.preventDefault();chooseState(row.code);}});
    svg.selectAll('text.state-count').data(known.filter(row=>row.year===Number(selectedYear))).join('text').attr('class','story-value state-count')
        .attr('x',row=>x(row.year)+inner(row.code)+inner.bandwidth()/2).attr('y',row=>y(row.value)-9)
        .attr('text-anchor','middle').text(row=>count(row.value));
    svg.append('text').attr('class','story-axis-label').attr('x',margin.left).attr('y',16).text('Recorded hospitalisations');
    svg.append('text').attr('class','story-axis-label').attr('x',(margin.left+width-margin.right)/2).attr('y',height-10).attr('text-anchor','middle').text('Year');
    const unknown=rows.filter(row=>row.value==null);
    document.getElementById('jurisdiction-user-bars-note').textContent=`Both state series use the same zero baseline. Values above the bars identify ${selectedYear}.${unknown.length?` ${unknown.length} unknown observation(s) are omitted, not zero.`:''}`;
}
function renderRoadUserComposition() {
    controls();summary();renderMap();renderAnnualBars();
}

return {stateCount,renderRoadUserComposition};
})();
modules["app"]=(()=>{
const { FILES, data, filters, d3, parseRows, loadDataset, setStatus, initializeTheme, handleChartArrowNavigation, hideTooltip }=modules["state"];
const { renderNationalTrend, setPriorityView }=modules["nationalChart"];
const { renderDemographics, setAgeView }=modules["demographicsCharts"];
const { updateSummary, renderRoadUserBars }=modules["roadUserCharts"];
const { renderRoadUserComposition }=modules["supplementaryCharts"];

function renderStory() { hideTooltip(); updateSummary(); renderNationalTrend(); renderRoadUserBars(); }
function renderAll() {
    // A failure in a supplementary chart must not prevent the main story from drawing.
    for (const [name, render] of [['Road-user comparison', renderStory], ['Age comparison', renderDemographics], ['Jurisdiction charts', renderRoadUserComposition]]) {
        try { render(); } catch (error) { reportError(`${name}: ${error.message}`); }
    }
}
function reportError(message) {
    const status = document.getElementById('data-status');
    status.hidden = false;
    status.textContent = `Chart notice: ${message}`;
    console.error(message);
}
async function loadStoryDataset(kind, path) {
    const snapshot = window.ROAD_STORY_CSVS?.[path];
    if (location.protocol === 'file:' && snapshot != null) return parseRows(d3.csvParse(snapshot), kind);
    try { return await loadDataset(kind, path); }
    catch (error) {
        if (snapshot != null) return parseRows(d3.csvParse(snapshot), kind);
        throw error;
    }
}
function populate(select, years) {
    select.replaceChildren(...years.map(year=>new Option(String(year),String(year))));
    select.value=String(years.at(-1)||'');
}
async function start() {
    initializeTheme(renderAll);
    document.addEventListener('keydown',handleChartArrowNavigation);
    const results=await Promise.all(Object.entries(FILES).map(async([kind,path])=>{
        try { return {kind,rows:await loadStoryDataset(kind,path)}; } catch(error) {return {kind,error};}
    }));
    const messages=[];
    for(const result of results) {
        if(result.error) messages.push(`${FILES[result.kind]} could not be loaded: ${result.error.message}`);
        else {data[result.kind]=result.rows; if(!result.rows.length)messages.push(`${FILES[result.kind]} contains no usable records.`);}
    }
    setStatus(messages);
    const comparison=document.getElementById('year-filter'),ageYear=document.getElementById('demographic-year-filter');
    populate(comparison,[...new Set(data.national.map(r=>r.year))].filter(y=>y>2011).sort((a,b)=>a-b));
    populate(ageYear,[...new Set(data.demographic.map(r=>r.year))].sort((a,b)=>a-b));
    filters.year=comparison.value; filters.demographicYear=ageYear.value; filters.user='Pedal cyclist';
    comparison.addEventListener('change',()=>{filters.year=comparison.value;renderStory();});
    ageYear.addEventListener('change',()=>{filters.demographicYear=ageYear.value;hideTooltip();renderDemographics();});
    document.querySelectorAll('[data-priority-view]').forEach(button=>button.addEventListener('click',()=>{hideTooltip();setPriorityView(button.dataset.priorityView);}));
    document.querySelectorAll('[data-age-view]').forEach(button=>button.addEventListener('click',()=>{hideTooltip();setAgeView(button.dataset.ageView);}));
    renderAll();
    window.ROAD_STORY_READY = true;
    let timer;
    window.addEventListener('resize',()=>{clearTimeout(timer);timer=setTimeout(renderAll,160);},{passive:true});
}
start().catch(error => reportError(error.message));

return {};
})();
})();

import { d3, data, filters, numberFormat, chartWidth, attachTooltip } from './state.js';

export const count = value => value == null ? 'Unknown' : numberFormat.format(value);
export const signed = value => value == null ? 'Unknown' : `${value > 0 ? '+' : value < 0 ? '-' : ''}${count(Math.abs(value))}`;
export const pct = value => value == null ? 'Unknown' : `${value > 0 ? '+' : ''}${value.toFixed(1)}%`;
export function total(rows) {
    return !rows.length || rows.some(r => r.value == null || r.suppressed) ? null : d3.sum(rows, r => r.value);
}
export function nationalCount(year, user = '') {
    const rows = data.national.filter(r => r.year === Number(year) && (!user || r.user === user));
    if (!user) {
        const expected = new Set(data.national.map(r => r.user));
        if ([...expected].some(u => !rows.some(r => r.user === u))) return null;
    }
    return total(rows);
}
export function endpointGroups() {
    return [...new Set(data.national.map(r => r.user))].map(user => {
        const before = nationalCount(2011, user), after = nationalCount(filters.year, user);
        return { user, before, after, change: before == null || after == null ? null : after - before };
    });
}
export function frame(id, height, label) {
    const container = document.getElementById(id);
    container.replaceChildren();
    const width = chartWidth(container);
    const measuredHeight = Math.max(180, Math.round(container.getBoundingClientRect().height || height));
    const svg = d3.select(container).append('svg').attr('viewBox', `0 0 ${width} ${measuredHeight}`).attr('preserveAspectRatio', 'none')
        .attr('role', 'img').attr('aria-label', label).attr('class', 'story-svg');
    svg.append('title').text(label);
    return { svg, width, height: measuredHeight };
}
export function horizontalAxis(svg, x, y, width, margin, title) {
    svg.append('g').attr('class', 'grid').attr('transform', `translate(0,${margin.top})`)
        .call(d3.axisTop(x).ticks(Math.max(3, Math.floor(width / 140))).tickSize(-(y - margin.top)).tickFormat(''))
        .call(g => g.select('.domain').remove());
    svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${y})`)
        .call(d3.axisBottom(x).ticks(Math.max(3, Math.floor(width / 140))).tickFormat(d3.format('~s')));
    svg.append('text').attr('class', 'story-axis-label').attr('x', (margin.left + width - margin.right) / 2)
        .attr('y', y + 43).attr('text-anchor', 'middle').text(title);
}
export function marks(selection, label) {
    selection.attr('tabindex', 0).attr('class', 'focusable-mark story-mark').attr('role', 'img')
        .attr('aria-label', label).attr('aria-keyshortcuts', 'ArrowUp ArrowDown ArrowLeft ArrowRight');
    attachTooltip(selection, label);
}
export function renderRoadUserBars() {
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

export function updateSummary() {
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

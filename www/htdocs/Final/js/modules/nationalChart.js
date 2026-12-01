import { d3, filters, attachTooltip } from './state.js';
import { endpointGroups, frame, horizontalAxis, marks, signed, count } from './roadUserCharts.js';

let view = 'change';
export function setPriorityView(next) { view = next === 'endpoints' ? 'endpoints' : 'change'; renderNationalTrend(); }
export function renderNationalTrend() {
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

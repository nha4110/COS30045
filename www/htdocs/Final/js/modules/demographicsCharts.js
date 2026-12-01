import { d3, data, filters, SERIES_COLORS } from './state.js';
import { total, frame, marks, count } from './roadUserCharts.js';

const AGES = ['0-7','8-16','17-25','26-39','40-64','65-74','75+'];
let view = 'stages';
export function setAgeView(next) { view = next === 'published' ? 'published' : 'stages'; renderDemographics(); }
export function ageCount(year, ages) {
    const rows = data.demographic.filter(r => r.user === 'Pedal cyclist' && r.year === Number(year) && ages.includes(r.age));
    // Both published binary categories must be present in every age band. Include any other recorded categories too.
    if (ages.some(age => ['Male','Female'].some(sex => !rows.some(r => r.age === age && r.sex === sex)))) return null;
    return total(rows);
}
export function renderDemographics() {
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

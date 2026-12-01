import { FILES, data, filters, d3, parseRows, loadDataset, setStatus, initializeTheme, handleChartArrowNavigation, hideTooltip } from './modules/state.js';
import { renderNationalTrend, setPriorityView } from './modules/nationalChart.js';
import { renderDemographics, setAgeView } from './modules/demographicsCharts.js';
import { updateSummary, renderRoadUserBars } from './modules/roadUserCharts.js';
import { renderRoadUserComposition } from './modules/supplementaryCharts.js';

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
    const updateHeaderHeight=()=>{
        const header=document.querySelector('.site-header');
        document.documentElement.style.setProperty('--header-h',`${Math.ceil(header.getBoundingClientRect().height)}px`);
    };
    const chartNodes=[...document.querySelectorAll('#national-chart,#jurisdiction-map-chart,#jurisdiction-user-bars-chart,#age-life-chart,#age-band-chart')];
    let lastSizeKey='';
    const redrawCharts=()=>{clearTimeout(timer);timer=setTimeout(()=>{
        updateHeaderHeight();
        const header=document.querySelector('.site-header').getBoundingClientRect();
        const dimensions=chartNodes.flatMap(node=>{const rect=node.getBoundingClientRect();return rect.width>0&&rect.height>0?[Math.round(rect.width),Math.round(rect.height)]:[];});
        const key=[Math.round(header.width),Math.round(header.height),...dimensions].join('x');
        if(key===lastSizeKey)return;
        lastSizeKey=key;
        renderNationalTrend();
        renderRoadUserComposition();
        renderDemographics();
    },180);};
    if ('ResizeObserver' in window) {
        const observer=new ResizeObserver(entries=>{
            if(entries.some(entry=>entry.contentRect.width>0))redrawCharts();
        });
        chartNodes.forEach(node=>observer.observe(node));
        document.querySelectorAll('.chart-stage,.state-chart-grid,.age-chart-panel-body').forEach(node=>observer.observe(node));
        const header=document.querySelector('.site-header');
        observer.observe(header);
        observer.observe(document.querySelector('.header-inner'));
        observer.observe(document.querySelector('.header-nav'));
        observer.observe(document.querySelector('.page-shell'));
    }
    updateHeaderHeight();
    window.addEventListener('resize',()=>{updateHeaderHeight();redrawCharts();},{passive:true});
    window.visualViewport?.addEventListener('resize',()=>{updateHeaderHeight();redrawCharts();},{passive:true});
    document.fonts?.ready.then(()=>{updateHeaderHeight();redrawCharts();});
}
start().catch(error => reportError(error.message));

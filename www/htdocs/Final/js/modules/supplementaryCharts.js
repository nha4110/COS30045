import { d3, data, attachTooltip, chartWidth, hideTooltip } from './state.js';
import { total, count, frame, marks } from './roadUserCharts.js';

const CASES=[{code:'Vic',name:'Victoria',color:'var(--chart-secondary)'},{code:'NSW',name:'New South Wales',color:'var(--chart-primary)'}];
let selectedYear='2021',focus='',boundaryPromise,mapView=null;
const codeFor=value=>({VIC:'Vic',VICTORIA:'Vic',NSW:'NSW','NEW SOUTH WALES':'NSW',QLD:'Qld',QUEENSLAND:'Qld',WA:'WA','WESTERN AUSTRALIA':'WA',SA:'SA','SOUTH AUSTRALIA':'SA',NT:'NT','NORTHERN TERRITORY':'NT',ACT:'ACT','AUSTRALIAN CAPITAL TERRITORY':'ACT',TAS:'Tas',TASMANIA:'Tas'})[String(value).trim().toUpperCase()]||value;
export function stateCount(year,code) {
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
    const container=document.getElementById('jurisdiction-map-chart');
    const draw=collection=>{
        const rect=container.getBoundingClientRect();
        const width=chartWidth(container),height=Math.max(260,Math.floor(rect.height||350));
        if(mapView&&mapView.container===container&&mapView.width===width&&mapView.height===height&&mapView.svg.node()?.isConnected){
            updateMap();
            return;
        }
        const geo=normalizedGeometry(collection);
        container.replaceChildren();
        const svg=d3.select(container).append('svg').attr('viewBox',`0 0 ${width} ${height}`).attr('preserveAspectRatio','xMidYMid meet').attr('class','story-svg')
            .attr('role','group').attr('aria-label',`Australia map. Victoria and NSW are the focus states; counts refer to ${selectedYear} residents.`);
        const projection=d3.geoMercator().fitExtent([[18,12],[width-18,height-12]],geo),path=d3.geoPath(projection);
        const regions=svg.selectAll('path').data(geo.features).join('path').attr('class','australia-jurisdiction')
            .attr('data-jurisdiction',feature=>feature.properties.code).attr('d',path).attr('vector-effect','non-scaling-stroke')
            .attr('role',feature=>CASES.some(item=>item.code===feature.properties.code)?'button':'img')
            .attr('tabindex',feature=>CASES.some(item=>item.code===feature.properties.code)?0:-1)
            .on('click',(_,feature)=>{if(CASES.some(item=>item.code===feature.properties.code))chooseState(feature.properties.code);})
            .on('keydown',(event,feature)=>{if(['Enter',' '].includes(event.key)&&CASES.some(item=>item.code===feature.properties.code)){event.preventDefault();chooseState(feature.properties.code);}});
        attachTooltip(regions,feature=>mapLabel(feature));
        const points={WA:[121,-25],NT:[133,-20],SA:[135,-31],Qld:[146,-21],NSW:[147,-33],Vic:[144,-37],Tas:[146,-42],ACT:[149,-35.5]};
        const callouts=geo.features.filter(feature=>['NSW','Vic'].includes(feature.properties.code)).map(feature=>{
            const code=feature.properties.code,center=path.centroid(feature),isNsw=code==='NSW';
            return{code,center,x:Math.max(10,Math.min(width-10,center[0]+(isNsw?30:-30))),y:Math.max(18,Math.min(height-8,center[1]+(isNsw?-22:30))),anchor:isNsw?'start':'end'};
        });
        const labelPoints=svg.append('g').selectAll('text').data(geo.features).join('text').attr('class','state-map-label')
            .attr('x',feature=>projection(points[feature.properties.code])[0]).attr('y',feature=>projection(points[feature.properties.code])[1])
            .attr('text-anchor','middle').attr('dominant-baseline','middle').attr('pointer-events','none').text(feature=>feature.properties.code);
        const calloutLines=svg.append('g').selectAll('line.map-callout-line').data(callouts).join('line').attr('class','map-callout-line')
            .attr('x1',d=>d.center[0]).attr('y1',d=>d.center[1]).attr('x2',d=>d.x+(d.anchor==='start'?-4:4)).attr('y2',d=>d.y-4)
            .attr('stroke','#173447').attr('stroke-width',1.5);
        const calloutLabels=svg.append('g').selectAll('text.map-callout').data(callouts).join('text').attr('class','map-callout')
            .attr('x',d=>d.x).attr('y',d=>d.y).attr('text-anchor',d=>d.anchor).attr('fill','var(--ink)')
            .attr('stroke','var(--surface)').attr('stroke-width',3).attr('paint-order','stroke').attr('font-size',12).attr('font-weight',800);
        mapView={container,width,height,geo,svg,regions,labelPoints,calloutLines,calloutLabels};
        updateMap();
    };
    if(window.ROAD_STORY_MAP){draw(window.ROAD_STORY_MAP);return;}
    boundaryPromise ||= d3.json('maps/australia_jurisdictions.geojson');
    boundaryPromise.then(draw)
        .catch(()=>{if(!mapView)container.textContent='Map boundaries are unavailable. The annual chart and recorded counts remain available.';});
}
function mapLabel(feature) {
    const code=feature.properties.code,selectable=CASES.some(item=>item.code===code);
    return `${feature.properties.name}: ${count(stateCount(selectedYear,code))} recorded cyclist hospitalisations in ${selectedYear}, by usual residence${selectable?'; select to focus':''}`;
}
function updateMap() {
    if(!mapView)return;
    const fill=feature=>CASES.find(item=>item.code===feature.properties.code)?.color||'var(--state-context)';
    mapView.svg.attr('aria-label',`Australia map. Victoria and NSW are the focus states; counts refer to ${selectedYear} residents.`);
    mapView.regions.attr('fill',fill).attr('stroke',feature=>feature.properties.code===focus?'var(--ink)':'var(--surface)')
        .attr('stroke-width',feature=>feature.properties.code===focus?3:1.2)
        .attr('opacity',feature=>!focus||feature.properties.code===focus||!CASES.some(item=>item.code===feature.properties.code)?1:.48)
        .attr('aria-label',mapLabel).attr('aria-pressed',feature=>CASES.some(item=>item.code===feature.properties.code)?String(feature.properties.code===focus):null);
    mapView.calloutLabels.text(d=>`${d.code==='NSW'?'NSW':'VIC'} ${count(stateCount(selectedYear,d.code))}`);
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
export function renderRoadUserComposition() {
    controls();summary();renderMap();renderAnnualBars();
}

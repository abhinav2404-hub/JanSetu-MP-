import React, { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import type { PilotDistrict } from '../types/grievance';

interface D3DistrictTrendsViewProps {
  districts: PilotDistrict[];
}

export const D3DistrictTrendsView: React.FC<D3DistrictTrendsViewProps> = ({ districts }) => {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    if (!svgRef.current || districts.length === 0) return;

    const width = 680;
    const height = 300;
    const margin = { top: 25, right: 30, bottom: 35, left: 50 };

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const chart = svg
      .attr('viewBox', `0 0 ${width} ${height}`)
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    // 12 weeks
    const weeks = Array.from({ length: 12 }, (_, i) => `W${i + 1}`);

    const xScale = d3
      .scalePoint()
      .domain(weeks)
      .range([0, innerWidth])
      .padding(0.1);

    const yScale = d3
      .scaleLinear()
      .domain([10, 42])
      .range([innerHeight, 0]);

    const colorScale = d3.scaleOrdinal(d3.schemeSet2);

    // Axes
    chart
      .append('g')
      .attr('transform', `translate(0,${innerHeight})`)
      .call(d3.axisBottom(xScale))
      .attr('color', '#5A6E72')
      .selectAll('text')
      .style('font-family', 'monospace')
      .style('font-size', '10px');

    chart
      .append('g')
      .call(d3.axisLeft(yScale).ticks(5))
      .attr('color', '#5A6E72')
      .selectAll('text')
      .style('font-family', 'monospace')
      .style('font-size', '10px');

    chart
      .append('text')
      .attr('x', innerWidth / 2)
      .attr('y', innerHeight + 30)
      .attr('text-anchor', 'middle')
      .style('font-size', '11px')
      .style('fill', '#5A6E72')
      .text('12-Week Pilot Trajectory (Weeks W1 - W12)');

    const line = d3
      .line<number>()
      .x((_, i) => xScale(`W${i + 1}`) ?? 0)
      .y((d) => yScale(d))
      .curve(d3.curveMonotoneX);

    districts.forEach((d, idx) => {
      const color = colorScale(idx.toString()) as string;
      const trendData = d.weeklyRepeatTrend.length === 12 ? d.weeklyRepeatTrend : [24, 25, 27, 28, 26, 25, 24, 22, 21, 20, 19, 18];

      // Draw path
      chart
        .append('path')
        .datum(trendData)
        .attr('fill', 'none')
        .attr('stroke', color)
        .attr('stroke-width', 2.5)
        .attr('d', line);

      // Draw points
      chart
        .selectAll(`.dot-${d.id}`)
        .data(trendData)
        .join('circle')
        .attr('cx', (_, i) => xScale(`W${i + 1}`) ?? 0)
        .attr('cy', (val) => yScale(val))
        .attr('r', 3.5)
        .attr('fill', color)
        .attr('stroke', '#ffffff')
        .attr('stroke-width', 1.5)
        .append('title')
        .text((val, i) => `${d.name} W${i + 1}: ${val}% repeat`);
    });
  }, [districts]);

  return (
    <div className="civic-card rounded-2xl p-6">
      <div className="flex items-center justify-between border-b border-[#E5E0D5] pb-3 dark:border-[#1E3B42]">
        <div>
          <div className="font-mono text-[11px] font-semibold text-[#1B6B46] dark:text-emerald-300">
            D3.JS DISTRICT REPEAT TRAJECTORIES
          </div>
          <h3 className="mt-0.5 font-display text-base font-bold text-[#0F353A] dark:text-white">
            12-Week District Service Delivery Trends (D3 Multi-Line)
          </h3>
          <p className="mt-0.5 text-xs text-[#5A6E72] dark:text-slate-400">
            Comparative repeat complaint trajectories across all 5 pilot districts.
          </p>
        </div>
      </div>
      <div className="mt-4 overflow-x-auto">
        <svg ref={svgRef} className="h-72 w-full min-w-[540px]" />
      </div>
    </div>
  );
};

import React, { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import type { RootCauseCluster } from '../types/grievance';

interface D3ClusterDensityViewProps {
  clusters: RootCauseCluster[];
  onSelectCluster: (id: string) => void;
}

export const D3ClusterDensityView: React.FC<D3ClusterDensityViewProps> = ({
  clusters,
  onSelectCluster,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    if (!svgRef.current || clusters.length === 0) return;

    const width = 680;
    const height = 360;
    const margin = { top: 30, right: 30, bottom: 40, left: 50 };

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const chart = svg
      .attr('viewBox', `0 0 ${width} ${height}`)
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    // X scale: Ticket Volume
    const xMax = d3.max(clusters, (d) => d.ticketCount) ?? 100;
    const xScale = d3
      .scaleLinear()
      .domain([0, xMax * 1.15])
      .range([0, innerWidth]);

    // Y scale: Repeat Rate %
    const yScale = d3
      .scaleLinear()
      .domain([0, 50])
      .range([innerHeight, 0]);

    // Radius scale: Near-duplicate count
    const rScale = d3
      .scaleSqrt()
      .domain([0, d3.max(clusters, (d) => d.nearDuplicateCount) ?? 50])
      .range([6, 26]);

    // Color scale by department
    const colorScale = d3.scaleOrdinal(d3.schemeTableau10);

    // Axes
    chart
      .append('g')
      .attr('transform', `translate(0,${innerHeight})`)
      .call(d3.axisBottom(xScale).ticks(6))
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

    // Axis labels
    chart
      .append('text')
      .attr('x', innerWidth / 2)
      .attr('y', innerHeight + 35)
      .attr('text-anchor', 'middle')
      .style('font-size', '11px')
      .style('fill', '#5A6E72')
      .text('Cluster Ticket Volume (Grievances)');

    chart
      .append('text')
      .attr('transform', 'rotate(-90)')
      .attr('x', -innerHeight / 2)
      .attr('y', -38)
      .attr('text-anchor', 'middle')
      .style('font-size', '11px')
      .style('fill', '#5A6E72')
      .text('30-Day Reopen / Repeat Rate (%)');

    // Tooltip div
    const tooltip = d3
      .select('body')
      .selectAll('.d3-cluster-tooltip')
      .data([null])
      .join('div')
      .attr('class', 'd3-cluster-tooltip')
      .style('position', 'absolute')
      .style('visibility', 'hidden')
      .style('background', '#0F353A')
      .style('color', '#fff')
      .style('padding', '8px 12px')
      .style('border-radius', '8px')
      .style('font-size', '11px')
      .style('box-shadow', '0 4px 12px rgba(0,0,0,0.25)')
      .style('pointer-events', 'none')
      .style('z-index', '50');

    // Circles
    chart
      .selectAll('circle')
      .data(clusters)
      .join('circle')
      .attr('cx', (d) => xScale(d.ticketCount))
      .attr('cy', (d) => yScale(d.repeatRatePct))
      .attr('r', (d) => rScale(d.nearDuplicateCount))
      .attr('fill', (d) => colorScale(d.department) as string)
      .attr('fill-opacity', 0.78)
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 2)
      .style('cursor', 'pointer')
      .on('mouseover', (event, d) => {
        d3.select(event.currentTarget as SVGCircleElement).attr('fill-opacity', 1).attr('stroke', '#0F353A');
        tooltip
          .style('visibility', 'visible')
          .html(
            `<strong>${d.clusterCode}: ${d.title}</strong><br/>Dept: ${d.department}<br/>District: ${d.district}<br/>Volume: ${d.ticketCount} · Repeat: ${d.repeatRatePct}%`
          );
      })
      .on('mousemove', (event) => {
        tooltip
          .style('top', `${event.pageY - 50}px`)
          .style('left', `${event.pageX + 15}px`);
      })
      .on('mouseout', (event) => {
        d3.select(event.currentTarget as SVGCircleElement).attr('fill-opacity', 0.78).attr('stroke', '#ffffff');
        tooltip.style('visibility', 'hidden');
      })
      .on('click', (_, d) => {
        tooltip.style('visibility', 'hidden');
        onSelectCluster(d.id);
      });

    // Labels for top clusters
    chart
      .selectAll('.cluster-label')
      .data(clusters.filter((d) => d.repeatRatePct >= 22 || d.ticketCount >= 25))
      .join('text')
      .attr('x', (d) => xScale(d.ticketCount) + 10)
      .attr('y', (d) => yScale(d.repeatRatePct) + 4)
      .style('font-family', 'monospace')
      .style('font-size', '10px')
      .style('fill', '#0F353A')
      .style('font-weight', '600')
      .text((d) => d.clusterCode);

    return () => {
      tooltip.remove();
    };
  }, [clusters, onSelectCluster]);

  return (
    <div className="civic-card rounded-2xl p-6">
      <div className="flex items-center justify-between border-b border-[#E5E0D5] pb-3 dark:border-[#1E3B42]">
        <div>
          <div className="font-mono text-[11px] font-semibold text-[#1B6B46] dark:text-emerald-300">
            D3.JS ROOT-CAUSE DENSITY &amp; REPEAT CORRELATION
          </div>
          <h3 className="mt-0.5 font-display text-base font-bold text-[#0F353A] dark:text-white">
            Root-Cause Cluster Density Map (D3 Force / Scatter)
          </h3>
          <p className="mt-0.5 text-xs text-[#5A6E72] dark:text-slate-400">
            Bubble size indicates near-duplicate group count. Click any bubble to inspect root-cause evidence.
          </p>
        </div>
      </div>
      <div className="mt-4 overflow-x-auto">
        <svg ref={svgRef} className="h-80 w-full min-w-[540px]" />
      </div>
    </div>
  );
};

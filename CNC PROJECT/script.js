/**
 * script.js
 * -----------------------------------------------------------------------------
 * UI Controller, Cytoscape.js Network Topology Manager, Step-by-Step Simulation
 * Player, Fault Simulator, and Network Editor for Dijkstra Routing Simulator.
 *
 * Depends on:
 *   - cytoscape (Cytoscape.js)
 *   - DijkstraEngine (from dijkstra.js)
 * -----------------------------------------------------------------------------
 */

(function () {
  'use strict';

  // ---------------------------------------------------------------------------
  // Default Network Specification (6 routers, 9 bidirectional connections)
  // ---------------------------------------------------------------------------
  const DEFAULT_NODES = [
    { id: 'R1', disabled: false, position: { x: 100, y: 240 } },
    { id: 'R2', disabled: false, position: { x: 295, y: 115 } },
    { id: 'R3', disabled: false, position: { x: 295, y: 365 } },
    { id: 'R4', disabled: false, position: { x: 525, y: 115 } },
    { id: 'R5', disabled: false, position: { x: 525, y: 365 } },
    { id: 'R6', disabled: false, position: { x: 720, y: 240 } }
  ];

  const DEFAULT_EDGES = [
    { id: 'E_R1_R2', source: 'R1', target: 'R2', weight: 4, disabled: false },
    { id: 'E_R1_R3', source: 'R1', target: 'R3', weight: 2, disabled: false },
    { id: 'E_R2_R3', source: 'R2', target: 'R3', weight: 1, disabled: false },
    { id: 'E_R2_R4', source: 'R2', target: 'R4', weight: 5, disabled: false },
    { id: 'E_R3_R4', source: 'R3', target: 'R4', weight: 8, disabled: false },
    { id: 'E_R3_R5', source: 'R3', target: 'R5', weight: 10, disabled: false },
    { id: 'E_R4_R5', source: 'R4', target: 'R5', weight: 2, disabled: false },
    { id: 'E_R4_R6', source: 'R4', target: 'R6', weight: 6, disabled: false },
    { id: 'E_R5_R6', source: 'R5', target: 'R6', weight: 3, disabled: false }
  ];

  // ---------------------------------------------------------------------------
  // Application State
  // ---------------------------------------------------------------------------
  const state = {
    nodes: [],
    edges: [],
    sourceId: 'R1',
    destinationId: 'R6',
    selectedElement: null, // { type: 'node' | 'edge', id: string }
    lastResult: null,
    rerouteNotice: null,
    sim: {
      active: false,
      playing: false,
      steps: [],
      currentIndex: -1,
      timerId: null,
      speedMs: 1100
    }
  };

  let cy = null;

  // ---------------------------------------------------------------------------
  // DOM References
  // ---------------------------------------------------------------------------
  const dom = {};

  function cacheDom() {
    dom.statRouters = document.getElementById('stat-routers');
    dom.statRoutersSub = document.getElementById('stat-routers-sub');
    dom.statConnections = document.getElementById('stat-connections');
    dom.statConnectionsSub = document.getElementById('stat-connections-sub');
    dom.statSource = document.getElementById('stat-source');
    dom.statDestination = document.getElementById('stat-destination');
    dom.statCost = document.getElementById('stat-cost');
    dom.statHops = document.getElementById('stat-hops');

    dom.sourceSelect = document.getElementById('source-select');
    dom.destinationSelect = document.getElementById('destination-select');
    dom.btnSwapEndpoints = document.getElementById('btn-swap-endpoints');

    dom.btnCalculate = document.getElementById('btn-calculate');
    dom.btnStartSim = document.getElementById('btn-start-simulation');
    dom.btnAddRouter = document.getElementById('btn-add-router');
    dom.btnAddConnection = document.getElementById('btn-add-connection');
    dom.btnRandomNetwork = document.getElementById('btn-random-network');
    dom.btnResetNetwork = document.getElementById('btn-reset-network');

    dom.linkFailureSelect = document.getElementById('link-failure-select');
    dom.btnToggleLinkFailure = document.getElementById('btn-toggle-link-failure');
    dom.failedLinksList = document.getElementById('failed-links-list');

    dom.routerFailureSelect = document.getElementById('router-failure-select');
    dom.btnToggleRouterFailure = document.getElementById('btn-toggle-router-failure');
    dom.failedRoutersList = document.getElementById('failed-routers-list');
    dom.btnRestoreAll = document.getElementById('btn-restore-all');

    dom.inspectorTypeBadge = document.getElementById('inspector-type-badge');
    dom.inspectorEmpty = document.getElementById('inspector-empty');
    dom.inspectorRouter = document.getElementById('inspector-router');
    dom.inspRouterId = document.getElementById('insp-router-id');
    dom.inspRouterStatus = document.getElementById('insp-router-status');
    dom.inspRouterLinks = document.getElementById('insp-router-links');
    dom.inspSetSource = document.getElementById('insp-set-source');
    dom.inspSetDest = document.getElementById('insp-set-dest');
    dom.inspToggleRouter = document.getElementById('insp-toggle-router');
    dom.inspDeleteRouter = document.getElementById('insp-delete-router');

    dom.inspectorEdge = document.getElementById('inspector-edge');
    dom.inspEdgeLabel = document.getElementById('insp-edge-label');
    dom.inspEdgeStatus = document.getElementById('insp-edge-status');
    dom.inspEdgeWeight = document.getElementById('insp-edge-weight');
    dom.inspSaveWeight = document.getElementById('insp-save-weight');
    dom.inspToggleEdge = document.getElementById('insp-toggle-edge');
    dom.inspDeleteEdge = document.getElementById('insp-delete-edge');

    dom.manageRoutersList = document.getElementById('manage-routers-list');
    dom.manageEdgesList = document.getElementById('manage-edges-list');

    dom.graphModeBadge = document.getElementById('graph-mode-badge');
    dom.btnLayoutAuto = document.getElementById('btn-layout-auto');
    dom.btnFitView = document.getElementById('btn-fit-view');
    dom.cyContainer = document.getElementById('cy');

    dom.resultStatusPill = document.getElementById('result-status-pill');
    dom.resultMessage = document.getElementById('result-message');
    dom.resultRerouteBanner = document.getElementById('result-reroute-banner');
    dom.resultPathVisual = document.getElementById('result-path-visual');
    dom.resultSummaryGrid = document.getElementById('result-summary-grid');
    dom.resTotalCost = document.getElementById('res-total-cost');
    dom.resTotalHops = document.getElementById('res-total-hops');
    dom.resRoutersList = document.getElementById('res-routers-list');

    dom.simStepCounter = document.getElementById('sim-step-counter');
    dom.simSpeed = document.getElementById('sim-speed');
    dom.btnSimPlay = document.getElementById('btn-sim-play');
    dom.btnSimPause = document.getElementById('btn-sim-pause');
    dom.btnSimPrev = document.getElementById('btn-sim-prev');
    dom.btnSimNext = document.getElementById('btn-sim-next');
    dom.btnSimReset = document.getElementById('btn-sim-reset');
    dom.simProgressFill = document.getElementById('sim-progress-fill');
    dom.simStepTag = document.getElementById('sim-step-tag');
    dom.simUpdatePill = document.getElementById('sim-update-pill');
    dom.simExplanationText = document.getElementById('sim-explanation-text');
    dom.simCurrentRouter = document.getElementById('sim-current-router');
    dom.simCheckingNeighbor = document.getElementById('sim-checking-neighbor');
    dom.simVisitedChips = document.getElementById('sim-visited-chips');
    dom.simUnvisitedChips = document.getElementById('sim-unvisited-chips');
    dom.tableSourceLabel = document.getElementById('table-source-label');
    dom.simDistanceTbody = document.getElementById('sim-distance-tbody');

    dom.modalAddRouter = document.getElementById('modal-add-router');
    dom.formAddRouter = document.getElementById('form-add-router');
    dom.inputRouterId = document.getElementById('input-router-id');
    dom.errorAddRouter = document.getElementById('error-add-router');

    dom.modalAddConnection = document.getElementById('modal-add-connection');
    dom.formAddConnection = document.getElementById('form-add-connection');
    dom.inputConnSource = document.getElementById('input-conn-source');
    dom.inputConnTarget = document.getElementById('input-conn-target');
    dom.inputConnWeight = document.getElementById('input-conn-weight');
    dom.errorAddConnection = document.getElementById('error-add-connection');

    dom.btnTryWorkedExample = document.getElementById('btn-try-worked-example');
    dom.navSimulator = document.getElementById('nav-simulator');
    dom.navLearn = document.getElementById('nav-learn');
    dom.toastContainer = document.getElementById('toast-container');
  }

  // ---------------------------------------------------------------------------
  // Utility Helpers
  // ---------------------------------------------------------------------------
  function sortRouterIds(ids) {
    return ids.slice().sort(function (a, b) {
      return a.localeCompare(b, undefined, { numeric: true });
    });
  }

  function findNode(id) {
    return state.nodes.find(function (n) { return n.id === id; }) || null;
  }

  function findEdge(id) {
    return state.edges.find(function (e) { return e.id === id; }) || null;
  }

  function findEdgeBetween(a, b) {
    return state.edges.find(function (e) {
      return (e.source === a && e.target === b) || (e.source === b && e.target === a);
    }) || null;
  }

  function isEdgeEffectivelyDown(edge) {
    if (edge.disabled) return true;
    const src = findNode(edge.source);
    const tgt = findNode(edge.target);
    return Boolean((src && src.disabled) || (tgt && tgt.disabled));
  }

  function makeEdgeId(a, b) {
    const pair = sortRouterIds([a, b]);
    return 'E_' + pair[0] + '_' + pair[1];
  }

  function getNextRouterId() {
    let n = state.nodes.length + 1;
    while (findNode('R' + n)) {
      n++;
    }
    return 'R' + n;
  }

  function showToast(message, type) {
    const toast = document.createElement('div');
    toast.className = 'toast' + (type ? ' toast-' + type : '');
    toast.textContent = message;
    dom.toastContainer.appendChild(toast);

    setTimeout(function () {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 0.25s ease';
      setTimeout(function () {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 260);
    }, 3200);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // ---------------------------------------------------------------------------
  // Cytoscape Initialization & Rendering
  // ---------------------------------------------------------------------------
  function initCytoscape() {
    if (typeof cytoscape === 'undefined') {
      dom.cyContainer.innerHTML =
        '<div style="padding:2rem;color:#f87171;text-align:center;">' +
        '<strong>Cytoscape.js failed to load.</strong><br/>' +
        'Please check your internet connection so the Cytoscape.js CDN script can load, then refresh this page.' +
        '</div>';
      return;
    }

    cy = cytoscape({
      container: dom.cyContainer,
      elements: [],
      minZoom: 0.45,
      maxZoom: 2.2,
      wheelSensitivity: 0.22,
      boxSelectionEnabled: false,
      style: [
        {
          selector: 'node',
          style: {
            'shape': 'ellipse',
            'width': 54,
            'height': 54,
            'background-color': '#172e4f',
            'border-width': 2.5,
            'border-color': '#3b82f6',
            'label': 'data(displayLabel)',
            'color': '#e8effa',
            'font-family': 'JetBrains Mono, Consolas, monospace',
            'font-size': 13,
            'font-weight': 700,
            'text-valign': 'center',
            'text-halign': 'center',
            'text-wrap': 'wrap',
            'transition-property': 'background-color, border-color, border-width, width, height, opacity',
            'transition-duration': '180ms'
          }
        },
        {
          selector: 'node.node-visited',
          style: {
            'background-color': '#1e3a8a',
            'border-color': '#60a5fa',
            'border-width': 3
          }
        },
        {
          selector: 'node.node-path',
          style: {
            'background-color': '#0e7490',
            'border-color': '#22d3ee',
            'border-width': 3.5
          }
        },
        {
          selector: 'node.node-source',
          style: {
            'background-color': '#065f46',
            'border-color': '#10b981',
            'border-width': 3.5
          }
        },
        {
          selector: 'node.node-dest',
          style: {
            'background-color': '#4c1d95',
            'border-color': '#a78bfa',
            'border-width': 3.5
          }
        },
        {
          selector: 'node.node-neighbor',
          style: {
            'border-color': '#fbbf24',
            'border-width': 3.5
          }
        },
        {
          selector: 'node.node-current',
          style: {
            'width': 60,
            'height': 60,
            'background-color': '#92400e',
            'border-color': '#fbbf24',
            'border-width': 4.5,
            'z-index': 30
          }
        },
        {
          selector: 'node.node-disabled',
          style: {
            'background-color': '#2c141c',
            'border-color': '#ef4444',
            'border-style': 'dashed',
            'border-width': 2.5,
            'color': '#fca5a5',
            'opacity': 0.7
          }
        },
        {
          selector: 'node:selected',
          style: {
            'overlay-color': '#22d3ee',
            'overlay-padding': 7,
            'overlay-opacity': 0.16
          }
        },
        {
          selector: 'edge',
          style: {
            'curve-style': 'bezier',
            'width': 3,
            'line-color': '#4b6485',
            'label': 'data(displayWeight)',
            'font-family': 'JetBrains Mono, Consolas, monospace',
            'font-size': 12,
            'font-weight': 700,
            'color': '#dbeafe',
            'text-background-color': '#0b1222',
            'text-background-opacity': 0.94,
            'text-background-padding': '4px',
            'text-background-shape': 'roundrectangle',
            'text-border-color': '#283d5e',
            'text-border-width': 1,
            'text-border-opacity': 1,
            'text-rotation': 'none',
            'transition-property': 'line-color, width, opacity',
            'transition-duration': '180ms'
          }
        },
        {
          selector: 'edge.edge-path',
          style: {
            'line-color': '#22d3ee',
            'width': 5,
            'color': '#22d3ee',
            'text-border-color': '#22d3ee',
            'z-index': 20
          }
        },
        {
          selector: 'edge.edge-active',
          style: {
            'line-color': '#fbbf24',
            'width': 5,
            'color': '#fbbf24',
            'text-border-color': '#fbbf24',
            'z-index': 30
          }
        },
        {
          selector: 'edge.edge-disabled',
          style: {
            'line-color': '#ef4444',
            'line-style': 'dashed',
            'width': 2.5,
            'opacity': 0.58,
            'color': '#f87171',
            'text-border-color': '#ef4444'
          }
        },
        {
          selector: 'edge:selected',
          style: {
            'overlay-color': '#22d3ee',
            'overlay-padding': 5,
            'overlay-opacity': 0.18
          }
        }
      ]
    });

    // Click handlers for interactive inspection
    cy.on('tap', 'node', function (evt) {
      const nodeId = evt.target.id();
      state.selectedElement = { type: 'node', id: nodeId };
      renderInspector();
    });

    cy.on('tap', 'edge', function (evt) {
      const edgeId = evt.target.id();
      state.selectedElement = { type: 'edge', id: edgeId };
      renderInspector();
    });

    cy.on('tap', function (evt) {
      if (evt.target === cy) {
        state.selectedElement = null;
        renderInspector();
      }
    });

    // Persist node positions when user drags routers
    cy.on('dragfree', 'node', function (evt) {
      const node = findNode(evt.target.id());
      if (node) {
        const pos = evt.target.position();
        node.position = { x: Math.round(pos.x), y: Math.round(pos.y) };
      }
    });
  }

  /**
   * Synchronizes Cytoscape elements from `state.nodes` and `state.edges`.
   * @param {boolean} runFit
   */
  function syncGraphElements(runFit) {
    if (!cy) return;

    const elements = [];

    for (let i = 0; i < state.nodes.length; i++) {
      const n = state.nodes[i];
      elements.push({
        group: 'nodes',
        data: {
          id: n.id,
          displayLabel: n.disabled ? n.id + '\n✕' : n.id
        },
        position: n.position ? { x: n.position.x, y: n.position.y } : { x: 350, y: 240 }
      });
    }

    for (let i = 0; i < state.edges.length; i++) {
      const e = state.edges[i];
      const down = isEdgeEffectivelyDown(e);
      elements.push({
        group: 'edges',
        data: {
          id: e.id,
          source: e.source,
          target: e.target,
          weight: e.weight,
          displayWeight: down ? e.weight + ' [DOWN]' : String(e.weight)
        }
      });
    }

    cy.elements().remove();
    cy.add(elements);

    if (runFit) {
      fitGraphView();
    }
  }

  function fitGraphView() {
    if (!cy || cy.elements().length === 0) return;
    cy.fit(cy.elements(), 45);
  }

  function runAutoLayout() {
    if (!cy || cy.nodes().length === 0) return;
    const layout = cy.layout({
      name: 'cose',
      animate: true,
      animationDuration: 350,
      padding: 45,
      nodeRepulsion: 9000,
      idealEdgeLength: 135,
      edgeElasticity: 100
    });
    layout.on('layoutstop', function () {
      cy.nodes().forEach(function (cyNode) {
        const node = findNode(cyNode.id());
        if (node) {
          const pos = cyNode.position();
          node.position = { x: Math.round(pos.x), y: Math.round(pos.y) };
        }
      });
      fitGraphView();
    });
    layout.run();
  }

  /**
   * Applies visual state classes to nodes and edges in Cytoscape based on
   * either the active simulation step or the latest shortest path calculation.
   */
  function updateGraphStyles() {
    if (!cy) return;

    cy.nodes().removeClass('node-source node-dest node-path node-current node-visited node-neighbor node-disabled');
    cy.edges().removeClass('edge-path edge-active edge-disabled');

    // Update labels & disabled styles first
    for (let i = 0; i < state.nodes.length; i++) {
      const n = state.nodes[i];
      const cyNode = cy.getElementById(n.id);
      if (!cyNode || cyNode.length === 0) continue;
      cyNode.data('displayLabel', n.disabled ? n.id + '\n✕' : n.id);
      if (n.disabled) {
        cyNode.addClass('node-disabled');
      }
    }

    for (let i = 0; i < state.edges.length; i++) {
      const e = state.edges[i];
      const cyEdge = cy.getElementById(e.id);
      if (!cyEdge || cyEdge.length === 0) continue;
      const down = isEdgeEffectivelyDown(e);
      cyEdge.data('displayWeight', down ? e.weight + ' [DOWN]' : String(e.weight));
      if (down) {
        cyEdge.addClass('edge-disabled');
      }
    }

    // Highlight source and destination (if not disabled)
    const srcNode = cy.getElementById(state.sourceId);
    const dstNode = cy.getElementById(state.destinationId);
    if (srcNode.length && !srcNode.hasClass('node-disabled')) {
      srcNode.addClass('node-source');
    }
    if (dstNode.length && !dstNode.hasClass('node-disabled')) {
      dstNode.addClass('node-dest');
    }

    // If step-by-step simulation is active, highlight current step state
    if (state.sim.active && state.sim.currentIndex >= 0 && state.sim.steps[state.sim.currentIndex]) {
      const step = state.sim.steps[state.sim.currentIndex];

      for (let i = 0; i < step.visited.length; i++) {
        const vNode = cy.getElementById(step.visited[i]);
        if (vNode.length && !vNode.hasClass('node-disabled')) {
          vNode.addClass('node-visited');
        }
      }

      if (step.path && step.path.length > 0) {
        for (let i = 0; i < step.path.length; i++) {
          const pNode = cy.getElementById(step.path[i]);
          if (pNode.length && !pNode.hasClass('node-disabled')) {
            pNode.addClass('node-path');
          }
        }
      }

      if (step.pathEdges && step.pathEdges.length > 0) {
        for (let i = 0; i < step.pathEdges.length; i++) {
          const pEdge = cy.getElementById(step.pathEdges[i]);
          if (pEdge.length && !pEdge.hasClass('edge-disabled')) {
            pEdge.addClass('edge-path');
          }
        }
      }

      if (step.neighborRouter) {
        const nNode = cy.getElementById(step.neighborRouter);
        if (nNode.length && !nNode.hasClass('node-disabled')) {
          nNode.addClass('node-neighbor');
        }
      }

      if (step.activeEdgeId) {
        const aEdge = cy.getElementById(step.activeEdgeId);
        if (aEdge.length && !aEdge.hasClass('edge-disabled')) {
          aEdge.addClass('edge-active');
        }
      }

      if (step.currentRouter && step.type !== 'complete') {
        const cNode = cy.getElementById(step.currentRouter);
        if (cNode.length && !cNode.hasClass('node-disabled')) {
          cNode.addClass('node-current');
        }
      }
      return;
    }

    // Otherwise highlight the computed shortest path
    if (state.lastResult && state.lastResult.reachable) {
      for (let i = 0; i < state.lastResult.path.length; i++) {
        const pNode = cy.getElementById(state.lastResult.path[i]);
        if (pNode.length && !pNode.hasClass('node-disabled')) {
          pNode.addClass('node-path');
        }
      }
      for (let i = 0; i < state.lastResult.pathEdges.length; i++) {
        const pEdge = cy.getElementById(state.lastResult.pathEdges[i]);
        if (pEdge.length && !pEdge.hasClass('edge-disabled')) {
          pEdge.addClass('edge-path');
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // UI Rendering (Selectors, Stats, Faults, Inspector, Results, Table)
  // ---------------------------------------------------------------------------
  function populateSelectors() {
    const sortedIds = sortRouterIds(state.nodes.map(function (n) { return n.id; }));

    // Ensure current source & destination exist
    if (sortedIds.length > 0 && !findNode(state.sourceId)) {
      state.sourceId = sortedIds[0];
    }
    if (sortedIds.length > 0 && !findNode(state.destinationId)) {
      state.destinationId = sortedIds[sortedIds.length - 1];
    }

    function fillRouterSelect(selectEl, selectedVal) {
      selectEl.innerHTML = '';
      for (let i = 0; i < sortedIds.length; i++) {
        const id = sortedIds[i];
        const node = findNode(id);
        const opt = document.createElement('option');
        opt.value = id;
        opt.textContent = node && node.disabled ? id + ' (Offline)' : id;
        if (id === selectedVal) opt.selected = true;
        selectEl.appendChild(opt);
      }
    }

    fillRouterSelect(dom.sourceSelect, state.sourceId);
    fillRouterSelect(dom.destinationSelect, state.destinationId);

    const prevRouterFaultSel = dom.routerFailureSelect.value;
    fillRouterSelect(dom.routerFailureSelect, findNode(prevRouterFaultSel) ? prevRouterFaultSel : (sortedIds[0] || ''));

    // Link failure selector
    const prevLinkFaultSel = dom.linkFailureSelect.value;
    dom.linkFailureSelect.innerHTML = '';
    const sortedEdges = state.edges.slice().sort(function (a, b) {
      return (a.source + a.target).localeCompare(b.source + b.target, undefined, { numeric: true });
    });

    if (sortedEdges.length === 0) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = 'No connections available';
      dom.linkFailureSelect.appendChild(opt);
    } else {
      for (let i = 0; i < sortedEdges.length; i++) {
        const e = sortedEdges[i];
        const opt = document.createElement('option');
        opt.value = e.id;
        opt.textContent = e.source + ' ↔ ' + e.target + ' (cost ' + e.weight + ')' + (e.disabled ? ' [FAILED]' : '');
        if (e.id === prevLinkFaultSel) opt.selected = true;
        dom.linkFailureSelect.appendChild(opt);
      }
    }

    updateFaultActionButtons();
  }

  function updateFaultActionButtons() {
    const selectedEdge = findEdge(dom.linkFailureSelect.value);
    if (!selectedEdge) {
      dom.btnToggleLinkFailure.disabled = true;
      dom.btnToggleLinkFailure.textContent = 'Simulate Link Failure';
      dom.btnToggleLinkFailure.className = 'btn btn-warning btn-sm';
    } else {
      dom.btnToggleLinkFailure.disabled = false;
      if (selectedEdge.disabled) {
        dom.btnToggleLinkFailure.textContent = 'Restore Link';
        dom.btnToggleLinkFailure.className = 'btn btn-success btn-sm';
      } else {
        dom.btnToggleLinkFailure.textContent = 'Simulate Link Failure';
        dom.btnToggleLinkFailure.className = 'btn btn-warning btn-sm';
      }
    }

    const selectedRouter = findNode(dom.routerFailureSelect.value);
    if (!selectedRouter) {
      dom.btnToggleRouterFailure.disabled = true;
      dom.btnToggleRouterFailure.textContent = 'Disable Router';
      dom.btnToggleRouterFailure.className = 'btn btn-danger btn-sm';
    } else {
      dom.btnToggleRouterFailure.disabled = false;
      if (selectedRouter.disabled) {
        dom.btnToggleRouterFailure.textContent = 'Restore Router';
        dom.btnToggleRouterFailure.className = 'btn btn-success btn-sm';
      } else {
        dom.btnToggleRouterFailure.textContent = 'Disable Router';
        dom.btnToggleRouterFailure.className = 'btn btn-danger btn-sm';
      }
    }
  }

  function renderFaultLists() {
    const failedLinks = state.edges.filter(function (e) { return e.disabled; });
    const failedRouters = state.nodes.filter(function (n) { return n.disabled; });

    dom.failedLinksList.innerHTML = '';
    if (failedLinks.length === 0) {
      dom.failedLinksList.innerHTML = '<span class="muted">No failed links</span>';
    } else {
      for (let i = 0; i < failedLinks.length; i++) {
        const edge = failedLinks[i];
        const chip = document.createElement('span');
        chip.className = 'fault-chip';
        chip.innerHTML =
          escapeHtml(edge.source + '↔' + edge.target) +
          ' <button type="button" data-restore-edge="' + escapeHtml(edge.id) + '" title="Restore connection">Restore</button>';
        dom.failedLinksList.appendChild(chip);
      }
    }

    dom.failedRoutersList.innerHTML = '';
    if (failedRouters.length === 0) {
      dom.failedRoutersList.innerHTML = '<span class="muted">All routers online</span>';
    } else {
      for (let i = 0; i < failedRouters.length; i++) {
        const node = failedRouters[i];
        const chip = document.createElement('span');
        chip.className = 'fault-chip';
        chip.innerHTML =
          escapeHtml(node.id) +
          ' <button type="button" data-restore-router="' + escapeHtml(node.id) + '" title="Restore router">Restore</button>';
        dom.failedRoutersList.appendChild(chip);
      }
    }

    if (failedLinks.length > 0 || failedRouters.length > 0) {
      dom.btnRestoreAll.classList.remove('hidden');
    } else {
      dom.btnRestoreAll.classList.add('hidden');
    }
  }

  function renderStats() {
    const totalRouters = state.nodes.length;
    const activeRouters = state.nodes.filter(function (n) { return !n.disabled; }).length;
    const totalEdges = state.edges.length;
    const activeEdges = state.edges.filter(function (e) { return !isEdgeEffectivelyDown(e); }).length;

    dom.statRouters.textContent = String(totalRouters);
    dom.statRoutersSub.textContent =
      activeRouters === totalRouters ? activeRouters + ' active' : activeRouters + ' active · ' + (totalRouters - activeRouters) + ' down';

    dom.statConnections.textContent = String(totalEdges);
    dom.statConnectionsSub.textContent =
      activeEdges === totalEdges ? activeEdges + ' up' : activeEdges + ' up · ' + (totalEdges - activeEdges) + ' down';

    dom.statSource.textContent = state.sourceId || '—';
    dom.statDestination.textContent = state.destinationId || '—';

    if (state.lastResult && state.lastResult.reachable) {
      dom.statCost.textContent = String(state.lastResult.totalCost);
      dom.statHops.textContent = String(state.lastResult.hops);
    } else {
      dom.statCost.textContent = '∞';
      dom.statHops.textContent = '—';
    }
  }

  function renderInspector() {
    if (!state.selectedElement) {
      dom.inspectorTypeBadge.textContent = 'None Selected';
      dom.inspectorEmpty.classList.remove('hidden');
      dom.inspectorRouter.classList.add('hidden');
      dom.inspectorEdge.classList.add('hidden');
      return;
    }

    if (state.selectedElement.type === 'node') {
      const node = findNode(state.selectedElement.id);
      if (!node) {
        state.selectedElement = null;
        renderInspector();
        return;
      }

      const incidentCount = state.edges.filter(function (e) {
        return e.source === node.id || e.target === node.id;
      }).length;

      dom.inspectorTypeBadge.textContent = 'Router';
      dom.inspectorEmpty.classList.add('hidden');
      dom.inspectorEdge.classList.add('hidden');
      dom.inspectorRouter.classList.remove('hidden');

      dom.inspRouterId.textContent = node.id;
      dom.inspRouterStatus.textContent = node.disabled ? 'Offline (Failed)' : 'Online';
      dom.inspRouterStatus.className = 'status-pill ' + (node.disabled ? 'status-danger' : 'status-success');
      dom.inspRouterLinks.textContent = 'Connected links: ' + incidentCount;
      dom.inspToggleRouter.textContent = node.disabled ? 'Restore Router' : 'Disable Router';
      dom.inspToggleRouter.className = 'btn btn-sm ' + (node.disabled ? 'btn-success' : 'btn-warning');
      return;
    }

    if (state.selectedElement.type === 'edge') {
      const edge = findEdge(state.selectedElement.id);
      if (!edge) {
        state.selectedElement = null;
        renderInspector();
        return;
      }

      const downByRouter = !edge.disabled && isEdgeEffectivelyDown(edge);
      dom.inspectorTypeBadge.textContent = 'Connection';
      dom.inspectorEmpty.classList.add('hidden');
      dom.inspectorRouter.classList.add('hidden');
      dom.inspectorEdge.classList.remove('hidden');

      dom.inspEdgeLabel.textContent = edge.source + ' ↔ ' + edge.target;
      dom.inspEdgeWeight.value = edge.weight;

      if (edge.disabled) {
        dom.inspEdgeStatus.textContent = 'Link Failed';
        dom.inspEdgeStatus.className = 'status-pill status-danger';
      } else if (downByRouter) {
        dom.inspEdgeStatus.textContent = 'Endpoint Offline';
        dom.inspEdgeStatus.className = 'status-pill status-warning';
      } else {
        dom.inspEdgeStatus.textContent = 'Active';
        dom.inspEdgeStatus.className = 'status-pill status-success';
      }

      dom.inspToggleEdge.textContent = edge.disabled ? 'Restore Link' : 'Disable Link';
      dom.inspToggleEdge.className = 'btn btn-sm ' + (edge.disabled ? 'btn-success' : 'btn-warning');
    }
  }

  function renderManageLists() {
    // Routers list
    dom.manageRoutersList.innerHTML = '';
    const sortedNodes = state.nodes.slice().sort(function (a, b) {
      return a.id.localeCompare(b.id, undefined, { numeric: true });
    });

    for (let i = 0; i < sortedNodes.length; i++) {
      const n = sortedNodes[i];
      const row = document.createElement('div');
      row.className = 'manage-row' + (n.disabled ? ' is-disabled' : '');
      row.innerHTML =
        '<span class="mono">' + escapeHtml(n.id) + (n.disabled ? ' [OFF]' : '') + '</span>' +
        '<div class="manage-row-actions">' +
        '<button type="button" class="tiny-btn" data-manage-toggle-router="' + escapeHtml(n.id) + '">' + (n.disabled ? 'Restore' : 'Fail') + '</button>' +
        '<button type="button" class="tiny-btn danger" data-manage-delete-router="' + escapeHtml(n.id) + '">Delete</button>' +
        '</div>';
      dom.manageRoutersList.appendChild(row);
    }

    // Connections list
    dom.manageEdgesList.innerHTML = '';
    if (state.edges.length === 0) {
      dom.manageEdgesList.innerHTML = '<span class="muted">No connections in network</span>';
      return;
    }

    const sortedEdges = state.edges.slice().sort(function (a, b) {
      return (a.source + a.target).localeCompare(b.source + b.target, undefined, { numeric: true });
    });

    for (let i = 0; i < sortedEdges.length; i++) {
      const e = sortedEdges[i];
      const row = document.createElement('div');
      row.className = 'manage-row' + (e.disabled ? ' is-disabled' : '');
      row.innerHTML =
        '<span class="mono">' + escapeHtml(e.source + '↔' + e.target) + ' (' + e.weight + ')</span>' +
        '<div class="manage-row-actions">' +
        '<button type="button" class="tiny-btn" data-manage-toggle-edge="' + escapeHtml(e.id) + '">' + (e.disabled ? 'Restore' : 'Fail') + '</button>' +
        '<button type="button" class="tiny-btn danger" data-manage-delete-edge="' + escapeHtml(e.id) + '">Delete</button>' +
        '</div>';
      dom.manageEdgesList.appendChild(row);
    }
  }

  function renderResultPanel() {
    const res = state.lastResult;

    if (state.rerouteNotice) {
      dom.resultRerouteBanner.textContent = state.rerouteNotice;
      dom.resultRerouteBanner.classList.remove('hidden');
    } else {
      dom.resultRerouteBanner.classList.add('hidden');
    }

    if (!res) {
      dom.resultStatusPill.textContent = 'Pending';
      dom.resultStatusPill.className = 'status-pill status-info';
      dom.resultMessage.textContent = 'Select source and destination routers, then click Calculate Shortest Path.';
      dom.resultMessage.className = 'result-message';
      dom.resultPathVisual.innerHTML = '';
      dom.resTotalCost.textContent = '—';
      dom.resTotalHops.textContent = '—';
      dom.resRoutersList.textContent = '—';
      return;
    }

    if (!res.success) {
      dom.resultStatusPill.textContent = 'Validation Error';
      dom.resultStatusPill.className = 'status-pill status-danger';
      dom.resultMessage.textContent = res.error || 'Unable to run Dijkstra\'s algorithm on this network.';
      dom.resultMessage.className = 'result-message is-error';
      dom.resultPathVisual.innerHTML = '';
      dom.resTotalCost.textContent = '—';
      dom.resTotalHops.textContent = '—';
      dom.resRoutersList.textContent = '—';
      return;
    }

    if (!res.reachable) {
      dom.resultStatusPill.textContent = 'No Path Exists';
      dom.resultStatusPill.className = 'status-pill status-danger';
      dom.resultMessage.textContent = res.reason || 'Destination router is unreachable from the selected source.';
      dom.resultMessage.className = 'result-message is-error';
      dom.resultPathVisual.innerHTML = '';
      dom.resTotalCost.textContent = '∞ (Unreachable)';
      dom.resTotalHops.textContent = '—';
      dom.resRoutersList.textContent = 'None';
      dom.graphModeBadge.textContent = 'Destination Unreachable';
      dom.graphModeBadge.className = 'mode-badge error';
      return;
    }

    // Reachable shortest path!
    dom.resultStatusPill.textContent = 'Optimal Path Found';
    dom.resultStatusPill.className = 'status-pill status-success';
    dom.resultMessage.className = 'result-message';
    dom.resultMessage.innerHTML =
      'Successfully computed the least-cost Network Layer route from <strong class="mono">' +
      escapeHtml(state.sourceId) + '</strong> to <strong class="mono">' +
      escapeHtml(state.destinationId) + '</strong> using Dijkstra\'s Shortest Path First algorithm.';

    // Build visual hop-by-hop path chain with individual link costs
    dom.resultPathVisual.innerHTML = '';
    for (let i = 0; i < res.path.length; i++) {
      const routerId = res.path[i];
      const badge = document.createElement('span');
      badge.className = 'path-node-badge';
      if (i === 0) badge.classList.add('is-source');
      if (i === res.path.length - 1) badge.classList.add('is-dest');
      badge.textContent = routerId;
      dom.resultPathVisual.appendChild(badge);

      if (i < res.path.length - 1) {
        const edge = findEdgeBetween(res.path[i], res.path[i + 1]);
        const arrow = document.createElement('span');
        arrow.className = 'path-arrow';
        arrow.innerHTML =
          '→' +
          (edge ? '<span class="path-arrow-cost">' + edge.weight + '</span>→' : '');
        dom.resultPathVisual.appendChild(arrow);
      }
    }

    dom.resTotalCost.textContent = String(res.totalCost);
    dom.resTotalHops.textContent = res.hops + (res.hops === 1 ? ' hop' : ' hops');
    dom.resRoutersList.textContent = res.path.join(' → ');

    if (!state.sim.active) {
      dom.graphModeBadge.textContent = 'Shortest Path Highlighted';
      dom.graphModeBadge.className = 'mode-badge';
    }
  }

  /**
   * Renders the Dijkstra Distance / Routing Table from either a live simulation
   * step snapshot or the final algorithm result.
   */
  function renderDistanceTable(distances, previous, visitedArr, currentRouter, updatedRouter, pathArr) {
    dom.tableSourceLabel.textContent = state.sourceId || '—';
    dom.simDistanceTbody.innerHTML = '';

    const visitedSet = new Set(visitedArr || []);
    const pathSet = new Set(pathArr || []);
    const sortedIds = sortRouterIds(state.nodes.map(function (n) { return n.id; }));

    for (let i = 0; i < sortedIds.length; i++) {
      const id = sortedIds[i];
      const node = findNode(id);
      const tr = document.createElement('tr');

      const distVal = distances && id in distances ? distances[id] : Infinity;
      const prevVal = previous && id in previous ? previous[id] : null;

      let statusText = 'Unvisited';
      let statusClass = 'status-info';

      if (node && node.disabled) {
        tr.classList.add('row-disabled');
        statusText = 'Disabled';
        statusClass = 'status-danger';
      } else if (id === updatedRouter) {
        tr.classList.add('row-updated');
        statusText = 'Updated!';
        statusClass = 'status-success';
      } else if (id === currentRouter) {
        tr.classList.add('row-current');
        statusText = 'Examining';
        statusClass = 'status-warning';
      } else if (visitedSet.has(id)) {
        statusText = pathSet.has(id) ? 'Visited · In Path' : 'Visited';
        statusClass = pathSet.has(id) ? 'status-success' : 'status-info';
        if (pathSet.has(id)) tr.classList.add('row-path');
      }

      const roleSuffix =
        id === state.sourceId && id === state.destinationId
          ? ' (Src/Dst)'
          : id === state.sourceId
            ? ' (Source)'
            : id === state.destinationId
              ? ' (Dest)'
              : '';

      tr.innerHTML =
        '<td class="mono"><strong>' + escapeHtml(id) + '</strong><span class="muted">' + roleSuffix + '</span></td>' +
        '<td class="mono">' + (node && node.disabled ? '—' : DijkstraEngine.formatDist(distVal)) + '</td>' +
        '<td class="mono">' + (prevVal ? escapeHtml(prevVal) : '—') + '</td>' +
        '<td><span class="status-pill ' + statusClass + '">' + statusText + '</span></td>';

      dom.simDistanceTbody.appendChild(tr);
    }
  }

  // ---------------------------------------------------------------------------
  // Dijkstra Execution & Step-by-Step Simulation Engine
  // ---------------------------------------------------------------------------
  function calculateShortestPath(options) {
    const opts = options || {};
    stopSimulationTimer();
    state.sim.active = false;
    state.sim.playing = false;
    state.sim.currentIndex = -1;

    if (!opts.preserveRerouteNotice) {
      state.rerouteNotice = null;
    }

    if (state.nodes.length === 0) {
      state.lastResult = null;
      state.sim.steps = [];
      renderAll();
      return null;
    }

    const result = DijkstraEngine.runDijkstra(
      state.nodes,
      state.edges,
      state.sourceId,
      state.destinationId
    );

    state.lastResult = result;
    state.sim.steps = result.steps || [];

    renderStats();
    renderResultPanel();
    updateGraphStyles();
    resetSimulationPanelDisplay(result);

    return result;
  }

  function resetSimulationPanelDisplay(result) {
    const total = state.sim.steps.length;
    dom.simStepCounter.textContent = total > 0 ? 'Ready (' + total + ' steps)' : 'Ready';
    dom.simProgressFill.style.width = '0%';
    dom.simStepTag.textContent = 'READY';
    dom.simUpdatePill.classList.add('hidden');
    dom.simExplanationText.innerHTML =
      'Shortest path calculated dynamically. Click <strong>Start Simulation</strong>, <strong>Play</strong>, or <strong>Next Step</strong> to step through every distance check and relaxation.';

    dom.simCurrentRouter.textContent = '—';
    dom.simCheckingNeighbor.textContent = '—';

    const lastStep = result && result.steps && result.steps.length > 0 ? result.steps[result.steps.length - 1] : null;
    if (lastStep) {
      renderChipSet(dom.simVisitedChips, lastStep.visited, 'visited', 'None');
      renderChipSet(dom.simUnvisitedChips, lastStep.unvisited, 'unvisited', 'None');
      renderDistanceTable(
        result.distances,
        result.previous,
        lastStep.visited,
        null,
        null,
        result.path
      );
    } else {
      dom.simVisitedChips.innerHTML = '<span class="muted">None</span>';
      dom.simUnvisitedChips.innerHTML = '<span class="muted">None</span>';
      renderDistanceTable({}, {}, [], null, null, []);
    }

    updateSimButtons();
  }

  function renderChipSet(container, items, chipClass, emptyLabel) {
    container.innerHTML = '';
    if (!items || items.length === 0) {
      container.innerHTML = '<span class="muted">' + emptyLabel + '</span>';
      return;
    }
    for (let i = 0; i < items.length; i++) {
      const span = document.createElement('span');
      span.className = 'mini-chip ' + chipClass;
      span.textContent = items[i];
      container.appendChild(span);
    }
  }

  function stopSimulationTimer() {
    if (state.sim.timerId !== null) {
      clearInterval(state.sim.timerId);
      state.sim.timerId = null;
    }
    state.sim.playing = false;
  }

  function startSimulation(autoPlay) {
    stopSimulationTimer();
    state.rerouteNotice = null;

    const result = DijkstraEngine.runDijkstra(
      state.nodes,
      state.edges,
      state.sourceId,
      state.destinationId
    );

    state.lastResult = result;
    state.sim.steps = result.steps || [];

    if (state.sim.steps.length === 0) {
      showToast(result.error || 'Cannot start simulation on empty network.', 'error');
      return;
    }

    state.sim.active = true;
    state.sim.currentIndex = 0;
    renderCurrentSimStep();

    if (autoPlay) {
      playSimulation();
    }
  }

  function playSimulation() {
    if (!state.sim.active || state.sim.currentIndex < 0) {
      startSimulation(true);
      return;
    }

    // If already at the final step, restart from step 0
    if (state.sim.currentIndex >= state.sim.steps.length - 1) {
      state.sim.currentIndex = 0;
      renderCurrentSimStep();
    }

    stopSimulationTimer();
    state.sim.playing = true;
    updateSimButtons();

    state.sim.timerId = setInterval(function () {
      if (state.sim.currentIndex < state.sim.steps.length - 1) {
        state.sim.currentIndex++;
        renderCurrentSimStep();
      } else {
        stopSimulationTimer();
        updateSimButtons();
      }
    }, state.sim.speedMs);
  }

  function pauseSimulation() {
    stopSimulationTimer();
    updateSimButtons();
  }

  function stepNext() {
    pauseSimulation();
    if (!state.sim.active) {
      startSimulation(false);
      return;
    }
    if (state.sim.currentIndex < state.sim.steps.length - 1) {
      state.sim.currentIndex++;
      renderCurrentSimStep();
    }
  }

  function stepPrev() {
    pauseSimulation();
    if (!state.sim.active || state.sim.currentIndex <= 0) return;
    state.sim.currentIndex--;
    renderCurrentSimStep();
  }

  function resetSimulation() {
    stopSimulationTimer();
    state.sim.active = false;
    state.sim.currentIndex = -1;
    calculateShortestPath({ preserveRerouteNotice: false });
    showToast('Simulation reset.', 'info');
  }

  function updateSimButtons() {
    const total = state.sim.steps.length;
    const idx = state.sim.currentIndex;

    dom.btnSimPlay.disabled = state.sim.playing || total === 0;
    dom.btnSimPause.disabled = !state.sim.playing;
    dom.btnSimPrev.disabled = !state.sim.active || idx <= 0;
    dom.btnSimNext.disabled = total === 0 || (state.sim.active && idx >= total - 1);
  }

  const STEP_LABELS = {
    init: 'INITIALIZE',
    select: 'SELECT MIN ROUTER',
    relax: 'DISTANCE UPDATED',
    no_update: 'NEIGHBOR CHECK',
    mark_visited: 'MARK VISITED',
    complete: 'SHORTEST PATH FOUND',
    unreachable: 'UNREACHABLE'
  };

  function renderCurrentSimStep() {
    const step = state.sim.steps[state.sim.currentIndex];
    if (!step) return;

    const total = state.sim.steps.length;
    const pct = total > 1 ? Math.round(((state.sim.currentIndex + 1) / total) * 100) : 100;

    dom.simStepCounter.textContent = 'Step ' + (state.sim.currentIndex + 1) + ' of ' + total;
    dom.simProgressFill.style.width = pct + '%';
    dom.simStepTag.textContent = STEP_LABELS[step.type] || 'STEP';
    dom.simExplanationText.textContent = step.explanation;

    if (step.updateDetail) {
      dom.simUpdatePill.textContent =
        step.updateDetail.router + ': ' +
        DijkstraEngine.formatDist(step.updateDetail.oldDist) + ' → ' +
        step.updateDetail.newDist + ' (via ' + step.updateDetail.via + ')';
      dom.simUpdatePill.classList.remove('hidden');
    } else {
      dom.simUpdatePill.classList.add('hidden');
    }

    dom.simCurrentRouter.textContent = step.currentRouter || '—';
    dom.simCheckingNeighbor.textContent = step.neighborRouter
      ? step.currentRouter + ' ↔ ' + step.neighborRouter
      : '—';

    renderChipSet(dom.simVisitedChips, step.visited, 'visited', 'None yet');
    renderChipSet(dom.simUnvisitedChips, step.unvisited, 'unvisited', 'None');

    renderDistanceTable(
      step.distances,
      step.previous,
      step.visited,
      step.type === 'complete' ? null : step.currentRouter,
      step.updatedRouter,
      step.path
    );

    if (step.type === 'complete') {
      dom.graphModeBadge.textContent = 'Simulation Complete · Path Found';
      dom.graphModeBadge.className = 'mode-badge';
    } else if (step.type === 'unreachable') {
      dom.graphModeBadge.textContent = 'Simulation Complete · Unreachable';
      dom.graphModeBadge.className = 'mode-badge error';
    } else {
      dom.graphModeBadge.textContent = 'Simulating Step ' + (state.sim.currentIndex + 1) + ' / ' + total;
      dom.graphModeBadge.className = 'mode-badge simulating';
    }

    renderStats();
    renderResultPanel();
    updateGraphStyles();
    updateSimButtons();
  }

  // ---------------------------------------------------------------------------
  // Fault Simulation (Link Failure & Router Failure)
  // ---------------------------------------------------------------------------
  function buildRerouteNotice(actionLabel, prevRes, nextRes) {
    const prevReachable = prevRes && prevRes.reachable;
    const nextReachable = nextRes && nextRes.reachable;

    if (prevReachable && !nextReachable) {
      return actionLabel + ' — No alternate path exists between ' + state.sourceId + ' and ' + state.destinationId +
        ' (previous path cost was ' + prevRes.totalCost + ').';
    }
    if (!prevReachable && nextReachable) {
      return actionLabel + ' — Connectivity restored! New shortest path: ' +
        nextRes.path.join(' → ') + ' (cost ' + nextRes.totalCost + ').';
    }
    if (prevReachable && nextReachable) {
      const samePath = prevRes.path.join('>') === nextRes.path.join('>');
      if (samePath && prevRes.totalCost === nextRes.totalCost) {
        return actionLabel + ' — Current shortest path (' + nextRes.path.join(' → ') + ', cost ' + nextRes.totalCost + ') was unaffected.';
      }
      const delta = nextRes.totalCost - prevRes.totalCost;
      const deltaStr = delta > 0 ? '+' + delta : String(delta);
      return actionLabel + ' — Routing decision changed! Previous: ' + prevRes.path.join(' → ') +
        ' (cost ' + prevRes.totalCost + ') → New: ' + nextRes.path.join(' → ') +
        ' (cost ' + nextRes.totalCost + ', ' + deltaStr + ').';
    }
    return actionLabel + ' — Destination ' + state.destinationId + ' remains unreachable.';
  }

  function toggleLinkFailure(edgeId) {
    const edge = findEdge(edgeId);
    if (!edge) return;

    const prevRes = state.lastResult;
    edge.disabled = !edge.disabled;

    const actionLabel = edge.disabled
      ? 'Link ' + edge.source + ' ↔ ' + edge.target + ' failed'
      : 'Link ' + edge.source + ' ↔ ' + edge.target + ' restored';

    const nextRes = DijkstraEngine.runDijkstra(state.nodes, state.edges, state.sourceId, state.destinationId);
    state.rerouteNotice = buildRerouteNotice(actionLabel, prevRes, nextRes);

    populateSelectors();
    renderFaultLists();
    renderInspector();
    renderManageLists();
    calculateShortestPath({ preserveRerouteNotice: true });

    showToast(actionLabel + '. Path recalculated.', edge.disabled ? 'warning' : 'success');
  }

  function toggleRouterFailure(routerId) {
    const node = findNode(routerId);
    if (!node) return;

    const prevRes = state.lastResult;
    node.disabled = !node.disabled;

    const actionLabel = node.disabled
      ? 'Router ' + node.id + ' disabled'
      : 'Router ' + node.id + ' restored';

    const nextRes = DijkstraEngine.runDijkstra(state.nodes, state.edges, state.sourceId, state.destinationId);
    state.rerouteNotice = buildRerouteNotice(actionLabel, prevRes, nextRes);

    populateSelectors();
    renderFaultLists();
    renderInspector();
    renderManageLists();
    calculateShortestPath({ preserveRerouteNotice: true });

    showToast(actionLabel + '. Path recalculated.', node.disabled ? 'warning' : 'success');
  }

  function restoreAllFaults() {
    const prevRes = state.lastResult;
    for (let i = 0; i < state.nodes.length; i++) state.nodes[i].disabled = false;
    for (let i = 0; i < state.edges.length; i++) state.edges[i].disabled = false;

    const nextRes = DijkstraEngine.runDijkstra(state.nodes, state.edges, state.sourceId, state.destinationId);
    state.rerouteNotice = buildRerouteNotice('All failed routers and links restored', prevRes, nextRes);

    populateSelectors();
    renderFaultLists();
    renderInspector();
    renderManageLists();
    calculateShortestPath({ preserveRerouteNotice: true });
    showToast('All failed links and routers have been restored.', 'success');
  }

  // ---------------------------------------------------------------------------
  // Network Editing (Add/Delete Router, Add/Edit/Delete Connection)
  // ---------------------------------------------------------------------------
  function openModal(modalEl) {
    modalEl.classList.remove('hidden');
  }

  function closeModal(modalEl) {
    modalEl.classList.add('hidden');
  }

  function openAddRouterModal() {
    dom.inputRouterId.value = getNextRouterId();
    dom.errorAddRouter.classList.add('hidden');
    openModal(dom.modalAddRouter);
    dom.inputRouterId.focus();
    dom.inputRouterId.select();
  }

  function handleAddRouterSubmit(evt) {
    evt.preventDefault();
    const raw = dom.inputRouterId.value.trim().toUpperCase();

    if (!raw) {
      dom.errorAddRouter.textContent = 'Please enter a Router ID (e.g., R7).';
      dom.errorAddRouter.classList.remove('hidden');
      return;
    }
    if (!/^[A-Z0-9_-]{1,10}$/.test(raw)) {
      dom.errorAddRouter.textContent = 'Use only letters, numbers, hyphens, or underscores (max 10 characters).';
      dom.errorAddRouter.classList.remove('hidden');
      return;
    }
    if (findNode(raw)) {
      dom.errorAddRouter.textContent = 'Router "' + raw + '" already exists. Choose a unique ID.';
      dom.errorAddRouter.classList.remove('hidden');
      return;
    }

    // Place new router at a clean position near the network perimeter
    const angle = (state.nodes.length * 1.15) % (Math.PI * 2);
    const pos = {
      x: Math.round(410 + Math.cos(angle) * 230),
      y: Math.round(240 + Math.sin(angle) * 165)
    };

    state.nodes.push({ id: raw, disabled: false, position: pos });
    state.selectedElement = { type: 'node', id: raw };

    closeModal(dom.modalAddRouter);
    syncGraphElements(true);
    populateSelectors();
    renderFaultLists();
    renderInspector();
    renderManageLists();
    calculateShortestPath();
    showToast('Added router ' + raw + '. Connect it to existing routers with "+ Add Connection".', 'success');
  }

  function deleteRouter(routerId) {
    if (state.nodes.length <= 2) {
      showToast('Keep at least 2 routers in the network to compute routes.', 'warning');
      return;
    }

    state.nodes = state.nodes.filter(function (n) { return n.id !== routerId; });
    state.edges = state.edges.filter(function (e) {
      return e.source !== routerId && e.target !== routerId;
    });

    if (state.selectedElement && state.selectedElement.id === routerId) {
      state.selectedElement = null;
    }

    syncGraphElements(false);
    populateSelectors();
    renderFaultLists();
    renderInspector();
    renderManageLists();
    calculateShortestPath();
    showToast('Deleted router ' + routerId + ' and its connections.', 'info');
  }

  function openAddConnectionModal() {
    if (state.nodes.length < 2) {
      showToast('Add at least two routers before creating a connection.', 'warning');
      return;
    }

    const sortedIds = sortRouterIds(state.nodes.map(function (n) { return n.id; }));
    dom.inputConnSource.innerHTML = '';
    dom.inputConnTarget.innerHTML = '';

    for (let i = 0; i < sortedIds.length; i++) {
      const id = sortedIds[i];
      const o1 = document.createElement('option');
      o1.value = id;
      o1.textContent = id;
      dom.inputConnSource.appendChild(o1);

      const o2 = document.createElement('option');
      o2.value = id;
      o2.textContent = id;
      dom.inputConnTarget.appendChild(o2);
    }

    // Default to two routers that aren't connected yet, if available
    let picked = false;
    for (let i = 0; i < sortedIds.length && !picked; i++) {
      for (let j = i + 1; j < sortedIds.length && !picked; j++) {
        if (!findEdgeBetween(sortedIds[i], sortedIds[j])) {
          dom.inputConnSource.value = sortedIds[i];
          dom.inputConnTarget.value = sortedIds[j];
          picked = true;
        }
      }
    }
    if (!picked) {
      dom.inputConnSource.value = sortedIds[0];
      dom.inputConnTarget.value = sortedIds[1];
    }

    dom.inputConnWeight.value = '4';
    dom.errorAddConnection.classList.add('hidden');
    openModal(dom.modalAddConnection);
    dom.inputConnWeight.focus();
  }

  function handleAddConnectionSubmit(evt) {
    evt.preventDefault();
    const src = dom.inputConnSource.value;
    const tgt = dom.inputConnTarget.value;
    const weight = Number(dom.inputConnWeight.value);

    if (!src || !tgt) {
      dom.errorAddConnection.textContent = 'Select both routers.';
      dom.errorAddConnection.classList.remove('hidden');
      return;
    }
    if (src === tgt) {
      dom.errorAddConnection.textContent = 'A router cannot connect to itself. Select two different routers.';
      dom.errorAddConnection.classList.remove('hidden');
      return;
    }
    if (findEdgeBetween(src, tgt)) {
      dom.errorAddConnection.textContent = 'A connection between ' + src + ' and ' + tgt + ' already exists.';
      dom.errorAddConnection.classList.remove('hidden');
      return;
    }
    if (dom.inputConnWeight.value.trim() === '' || Number.isNaN(weight) || !Number.isFinite(weight)) {
      dom.errorAddConnection.textContent = 'Enter a valid numeric link cost.';
      dom.errorAddConnection.classList.remove('hidden');
      return;
    }
    if (weight < 0) {
      dom.errorAddConnection.textContent =
        'Link cost cannot be negative (' + weight + '). Dijkstra\'s algorithm requires non-negative edge weights (≥ 0).';
      dom.errorAddConnection.classList.remove('hidden');
      return;
    }

    const edgeId = makeEdgeId(src, tgt);
    state.edges.push({
      id: edgeId,
      source: src,
      target: tgt,
      weight: weight,
      disabled: false
    });

    state.selectedElement = { type: 'edge', id: edgeId };
    closeModal(dom.modalAddConnection);
    syncGraphElements(false);
    populateSelectors();
    renderFaultLists();
    renderInspector();
    renderManageLists();
    calculateShortestPath();
    showToast('Added bidirectional link ' + src + ' ↔ ' + tgt + ' (cost ' + weight + ').', 'success');
  }

  function updateEdgeWeight(edgeId, rawValue) {
    const edge = findEdge(edgeId);
    if (!edge) return;

    const parsed = Number(rawValue);
    if (String(rawValue).trim() === '' || Number.isNaN(parsed) || !Number.isFinite(parsed) || parsed < 0) {
      showToast('Invalid cost: Dijkstra requires a non-negative number (≥ 0).', 'error');
      dom.inspEdgeWeight.value = edge.weight;
      return;
    }

    edge.weight = parsed;
    populateSelectors();
    renderManageLists();
    calculateShortestPath();
    showToast('Updated link ' + edge.source + ' ↔ ' + edge.target + ' cost to ' + parsed + '.', 'success');
  }

  function deleteEdge(edgeId) {
    const edge = findEdge(edgeId);
    if (!edge) return;

    state.edges = state.edges.filter(function (e) { return e.id !== edgeId; });
    if (state.selectedElement && state.selectedElement.id === edgeId) {
      state.selectedElement = null;
    }

    syncGraphElements(false);
    populateSelectors();
    renderFaultLists();
    renderInspector();
    renderManageLists();
    calculateShortestPath();
    showToast('Deleted connection ' + edge.source + ' ↔ ' + edge.target + '.', 'info');
  }

  // ---------------------------------------------------------------------------
  // Default Network & Random Network Generator
  // ---------------------------------------------------------------------------
  function loadDefaultNetwork(silent) {
    stopSimulationTimer();
    state.sim.active = false;
    state.sim.currentIndex = -1;
    state.selectedElement = null;
    state.rerouteNotice = null;

    state.nodes = DEFAULT_NODES.map(function (n) {
      return { id: n.id, disabled: false, position: { x: n.position.x, y: n.position.y } };
    });
    state.edges = DEFAULT_EDGES.map(function (e) {
      return { id: e.id, source: e.source, target: e.target, weight: e.weight, disabled: false };
    });

    state.sourceId = 'R1';
    state.destinationId = 'R6';

    syncGraphElements(true);
    populateSelectors();
    renderFaultLists();
    renderInspector();
    renderManageLists();
    calculateShortestPath();

    if (!silent) {
      showToast('Restored default 6-router network (R1 → R6).', 'info');
    }
  }

  function generateRandomNetwork() {
    stopSimulationTimer();
    state.sim.active = false;
    state.sim.currentIndex = -1;
    state.selectedElement = null;
    state.rerouteNotice = null;

    const routerCount = 6 + Math.floor(Math.random() * 4); // 6 to 9 routers
    const nodes = [];
    const edges = [];

    // Arrange routers cleanly in an elliptical/mesh layout for crisp visual clarity
    const centerX = 420;
    const centerY = 240;
    const rx = 285;
    const ry = 165;

    for (let i = 0; i < routerCount; i++) {
      const angle = Math.PI + (i / routerCount) * Math.PI * 2;
      // Add slight organic offset so it looks like a natural topology
      const jitterX = (Math.random() - 0.5) * 32;
      const jitterY = (Math.random() - 0.5) * 28;
      nodes.push({
        id: 'R' + (i + 1),
        disabled: false,
        position: {
          x: Math.round(centerX + Math.cos(angle) * rx + jitterX),
          y: Math.round(centerY + Math.sin(angle) * ry + jitterY)
        }
      });
    }

    const edgeSet = new Set();
    function addLink(a, b) {
      if (a === b) return false;
      const key = makeEdgeId(a, b);
      if (edgeSet.has(key)) return false;
      edgeSet.add(key);
      edges.push({
        id: key,
        source: a,
        target: b,
        weight: 1 + Math.floor(Math.random() * 14),
        disabled: false
      });
      return true;
    }

    // 1. Build a guaranteed connected spanning backbone
    for (let i = 1; i < routerCount; i++) {
      const targetIdx = Math.floor(Math.random() * i);
      addLink(nodes[i].id, nodes[targetIdx].id);
    }

    // 2. Add extra redundant links for realistic multipath routing & fault failover
    const extraLinks = Math.max(4, Math.floor(routerCount * 0.85));
    let attempts = 0;
    let added = 0;
    while (added < extraLinks && attempts < 80) {
      attempts++;
      const a = nodes[Math.floor(Math.random() * routerCount)].id;
      const b = nodes[Math.floor(Math.random() * routerCount)].id;
      if (addLink(a, b)) added++;
    }

    state.nodes = nodes;
    state.edges = edges;
    state.sourceId = 'R1';
    state.destinationId = 'R' + routerCount;

    syncGraphElements(true);
    populateSelectors();
    renderFaultLists();
    renderInspector();
    renderManageLists();
    calculateShortestPath();
    showToast('Generated random network with ' + routerCount + ' routers and ' + edges.length + ' links.', 'success');
  }

  function renderAll() {
    populateSelectors();
    renderStats();
    renderFaultLists();
    renderInspector();
    renderManageLists();
    renderResultPanel();
    updateGraphStyles();
  }

  // ---------------------------------------------------------------------------
  // Event Binding
  // ---------------------------------------------------------------------------
  function bindEvents() {
    // Source / Destination selectors
    dom.sourceSelect.addEventListener('change', function () {
      state.sourceId = dom.sourceSelect.value;
      calculateShortestPath();
    });

    dom.destinationSelect.addEventListener('change', function () {
      state.destinationId = dom.destinationSelect.value;
      calculateShortestPath();
    });

    dom.btnSwapEndpoints.addEventListener('click', function () {
      const temp = state.sourceId;
      state.sourceId = state.destinationId;
      state.destinationId = temp;
      populateSelectors();
      calculateShortestPath();
    });

    // Primary Dashboard Buttons
    dom.btnCalculate.addEventListener('click', function () {
      calculateShortestPath();
      showToast('Shortest path calculated using Dijkstra\'s algorithm.', 'success');
    });

    dom.btnStartSim.addEventListener('click', function () {
      startSimulation(true);
    });

    dom.btnAddRouter.addEventListener('click', openAddRouterModal);
    dom.btnAddConnection.addEventListener('click', openAddConnectionModal);
    dom.btnRandomNetwork.addEventListener('click', generateRandomNetwork);
    dom.btnResetNetwork.addEventListener('click', function () {
      loadDefaultNetwork(false);
    });

    // Graph toolbar
    dom.btnLayoutAuto.addEventListener('click', runAutoLayout);
    dom.btnFitView.addEventListener('click', fitGraphView);

    // Fault Simulation Controls
    dom.linkFailureSelect.addEventListener('change', updateFaultActionButtons);
    dom.routerFailureSelect.addEventListener('change', updateFaultActionButtons);

    dom.btnToggleLinkFailure.addEventListener('click', function () {
      if (dom.linkFailureSelect.value) {
        toggleLinkFailure(dom.linkFailureSelect.value);
      }
    });

    dom.btnToggleRouterFailure.addEventListener('click', function () {
      if (dom.routerFailureSelect.value) {
        toggleRouterFailure(dom.routerFailureSelect.value);
      }
    });

    dom.btnRestoreAll.addEventListener('click', restoreAllFaults);

    // Delegate restore chip buttons
    dom.failedLinksList.addEventListener('click', function (evt) {
      const btn = evt.target.closest('[data-restore-edge]');
      if (btn) toggleLinkFailure(btn.getAttribute('data-restore-edge'));
    });

    dom.failedRoutersList.addEventListener('click', function (evt) {
      const btn = evt.target.closest('[data-restore-router]');
      if (btn) toggleRouterFailure(btn.getAttribute('data-restore-router'));
    });

    // Element Inspector Controls
    dom.inspSetSource.addEventListener('click', function () {
      if (!state.selectedElement || state.selectedElement.type !== 'node') return;
      state.sourceId = state.selectedElement.id;
      populateSelectors();
      calculateShortestPath();
      showToast('Source router set to ' + state.sourceId + '.', 'info');
    });

    dom.inspSetDest.addEventListener('click', function () {
      if (!state.selectedElement || state.selectedElement.type !== 'node') return;
      state.destinationId = state.selectedElement.id;
      populateSelectors();
      calculateShortestPath();
      showToast('Destination router set to ' + state.destinationId + '.', 'info');
    });

    dom.inspToggleRouter.addEventListener('click', function () {
      if (!state.selectedElement || state.selectedElement.type !== 'node') return;
      toggleRouterFailure(state.selectedElement.id);
    });

    dom.inspDeleteRouter.addEventListener('click', function () {
      if (!state.selectedElement || state.selectedElement.type !== 'node') return;
      deleteRouter(state.selectedElement.id);
    });

    dom.inspSaveWeight.addEventListener('click', function () {
      if (!state.selectedElement || state.selectedElement.type !== 'edge') return;
      updateEdgeWeight(state.selectedElement.id, dom.inspEdgeWeight.value);
    });

    dom.inspToggleEdge.addEventListener('click', function () {
      if (!state.selectedElement || state.selectedElement.type !== 'edge') return;
      toggleLinkFailure(state.selectedElement.id);
    });

    dom.inspDeleteEdge.addEventListener('click', function () {
      if (!state.selectedElement || state.selectedElement.type !== 'edge') return;
      deleteEdge(state.selectedElement.id);
    });

    // Manage All Drawer delegations
    dom.manageRoutersList.addEventListener('click', function (evt) {
      const toggleBtn = evt.target.closest('[data-manage-toggle-router]');
      if (toggleBtn) {
        toggleRouterFailure(toggleBtn.getAttribute('data-manage-toggle-router'));
        return;
      }
      const delBtn = evt.target.closest('[data-manage-delete-router]');
      if (delBtn) {
        deleteRouter(delBtn.getAttribute('data-manage-delete-router'));
      }
    });

    dom.manageEdgesList.addEventListener('click', function (evt) {
      const toggleBtn = evt.target.closest('[data-manage-toggle-edge]');
      if (toggleBtn) {
        toggleLinkFailure(toggleBtn.getAttribute('data-manage-toggle-edge'));
        return;
      }
      const delBtn = evt.target.closest('[data-manage-delete-edge]');
      if (delBtn) {
        deleteEdge(delBtn.getAttribute('data-manage-delete-edge'));
      }
    });

    // Step-by-Step Simulation Controls
    dom.btnSimPlay.addEventListener('click', playSimulation);
    dom.btnSimPause.addEventListener('click', pauseSimulation);
    dom.btnSimNext.addEventListener('click', stepNext);
    dom.btnSimPrev.addEventListener('click', stepPrev);
    dom.btnSimReset.addEventListener('click', resetSimulation);

    dom.simSpeed.addEventListener('change', function () {
      state.sim.speedMs = Number(dom.simSpeed.value) || 1100;
      if (state.sim.playing) {
        playSimulation();
      }
    });

    // Modals
    dom.formAddRouter.addEventListener('submit', handleAddRouterSubmit);
    dom.formAddConnection.addEventListener('submit', handleAddConnectionSubmit);

    document.querySelectorAll('[data-close-modal]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const modal = document.getElementById(btn.getAttribute('data-close-modal'));
        if (modal) closeModal(modal);
      });
    });

    [dom.modalAddRouter, dom.modalAddConnection].forEach(function (backdrop) {
      backdrop.addEventListener('click', function (evt) {
        if (evt.target === backdrop) closeModal(backdrop);
      });
    });

    document.addEventListener('keydown', function (evt) {
      if (evt.key === 'Escape') {
        closeModal(dom.modalAddRouter);
        closeModal(dom.modalAddConnection);
      }
    });

    // Worked Example Quick Launch
    dom.btnTryWorkedExample.addEventListener('click', function () {
      loadDefaultNetwork(true);
      document.getElementById('simulator-dashboard').scrollIntoView({ behavior: 'smooth' });
      setTimeout(function () {
        startSimulation(true);
      }, 350);
    });

    // Header Nav active state toggle
    dom.navSimulator.addEventListener('click', function () {
      dom.navSimulator.classList.add('active');
      dom.navLearn.classList.remove('active');
    });
    dom.navLearn.addEventListener('click', function () {
      dom.navLearn.classList.add('active');
      dom.navSimulator.classList.remove('active');
    });
  }

  // ---------------------------------------------------------------------------
  // Bootstrap Application
  // ---------------------------------------------------------------------------
  document.addEventListener('DOMContentLoaded', function () {
    cacheDom();
    initCytoscape();
    bindEvents();
    loadDefaultNetwork(true);
  });
})();

/**
 * dijkstra.js
 * -----------------------------------------------------------------------------
 * Pure JavaScript implementation of Dijkstra's Shortest Path First (SPF)
 * algorithm for OSI Network Layer (Layer 3) link-state routing simulation.
 *
 * Kept completely independent of DOM / UI / Cytoscape code so it is easy to
 * study, maintain, and unit-test.
 * -----------------------------------------------------------------------------
 */

(function (globalScope) {
  'use strict';

  /**
   * Deep-copies a flat key->value dictionary for immutable step snapshots.
   * @param {Object} obj
   * @returns {Object}
   */
  function cloneMap(obj) {
    const copy = {};
    const keys = Object.keys(obj);
    for (let i = 0; i < keys.length; i++) {
      copy[keys[i]] = obj[keys[i]];
    }
    return copy;
  }

  /**
   * Formats a distance value for human-readable explanations.
   * @param {number} value
   * @returns {string}
   */
  function formatDist(value) {
    return value === Infinity ? '∞' : String(value);
  }

  /**
   * Validates network input before executing Dijkstra's algorithm.
   * Dijkstra's algorithm requires all edge weights to be non-negative (>= 0).
   *
   * @param {Array<{id: string, disabled?: boolean}>} nodes
   * @param {Array<{id: string, source: string, target: string, weight: number, disabled?: boolean}>} edges
   * @returns {{valid: boolean, error?: string}}
   */
  function validateGraph(nodes, edges) {
    if (!Array.isArray(nodes) || !Array.isArray(edges)) {
      return { valid: false, error: 'Invalid graph structure: nodes and edges must be arrays.' };
    }

    const nodeIds = new Set();
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      if (!node || typeof node.id !== 'string' || node.id.trim() === '') {
        return { valid: false, error: 'Every router must have a valid non-empty ID.' };
      }
      if (nodeIds.has(node.id)) {
        return { valid: false, error: 'Duplicate router ID detected: ' + node.id };
      }
      nodeIds.add(node.id);
    }

    for (let i = 0; i < edges.length; i++) {
      const edge = edges[i];
      if (typeof edge.weight !== 'number' || Number.isNaN(edge.weight) || !Number.isFinite(edge.weight)) {
        return { valid: false, error: 'Connection "' + edge.id + '" has an invalid cost.' };
      }
      if (edge.weight < 0) {
        return {
          valid: false,
          error: 'Negative link cost (' + edge.weight + ') detected on ' + edge.source + '–' + edge.target +
            '. Dijkstra\'s algorithm does not support negative edge weights.'
        };
      }
    }

    return { valid: true };
  }

  /**
   * Builds an adjacency list for active (enabled) routers and links.
   * Connections are treated as bidirectional (undirected) by default.
   *
   * @param {Array} nodes
   * @param {Array} edges
   * @returns {{activeNodes: Set<string>, disabledNodes: Set<string>, adjacency: Object}}
   */
  function buildAdjacencyList(nodes, edges) {
    const activeNodes = new Set();
    const disabledNodes = new Set();
    const adjacency = {};

    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      if (node.disabled) {
        disabledNodes.add(node.id);
      } else {
        activeNodes.add(node.id);
        adjacency[node.id] = [];
      }
    }

    for (let i = 0; i < edges.length; i++) {
      const edge = edges[i];
      // Skip disabled links or links connected to a failed router
      if (edge.disabled) continue;
      if (!activeNodes.has(edge.source) || !activeNodes.has(edge.target)) continue;

      adjacency[edge.source].push({
        neighbor: edge.target,
        weight: edge.weight,
        edgeId: edge.id
      });
      adjacency[edge.target].push({
        neighbor: edge.source,
        weight: edge.weight,
        edgeId: edge.id
      });
    }

    // Sort neighbors alphabetically for deterministic, easy-to-follow stepping
    const activeIds = Array.from(activeNodes);
    for (let i = 0; i < activeIds.length; i++) {
      adjacency[activeIds[i]].sort(function (a, b) {
        return a.neighbor.localeCompare(b.neighbor, undefined, { numeric: true });
      });
    }

    return { activeNodes, disabledNodes, adjacency };
  }

  /**
   * Reconstructs the shortest path from sourceId to destinationId using the
   * previous-router table and edge lookup.
   *
   * @param {string} sourceId
   * @param {string} destinationId
   * @param {Object} previous
   * @param {Object} previousEdge
   * @returns {{path: Array<string>, pathEdges: Array<string>}}
   */
  function reconstructPath(sourceId, destinationId, previous, previousEdge) {
    const path = [];
    const pathEdges = [];
    let cursor = destinationId;
    const guard = new Set();

    while (cursor !== null && cursor !== undefined) {
      if (guard.has(cursor)) {
        // Defensive cycle guard
        return { path: [], pathEdges: [] };
      }
      guard.add(cursor);
      path.unshift(cursor);

      if (cursor === sourceId) {
        break;
      }

      if (previousEdge[cursor]) {
        pathEdges.unshift(previousEdge[cursor]);
      }
      cursor = previous[cursor];
    }

    if (path.length === 0 || path[0] !== sourceId) {
      return { path: [], pathEdges: [] };
    }

    return { path, pathEdges };
  }

  /**
   * Runs Dijkstra's Shortest Path Algorithm from sourceId to destinationId,
   * returning both the final shortest path result and a complete list of
   * educational step-by-step snapshots.
   *
   * @param {Array<{id: string, disabled?: boolean}>} nodes
   * @param {Array<{id: string, source: string, target: string, weight: number, disabled?: boolean}>} edges
   * @param {string} sourceId
   * @param {string} destinationId
   * @returns {Object} Detailed result object containing path, cost, hops, steps, distances, previous, etc.
   */
  function runDijkstra(nodes, edges, sourceId, destinationId) {
    const validation = validateGraph(nodes, edges);
    if (!validation.valid) {
      return {
        success: false,
        reachable: false,
        error: validation.error,
        path: [],
        pathEdges: [],
        totalCost: Infinity,
        hops: 0,
        distances: {},
        previous: {},
        steps: []
      };
    }

    const nodeMap = {};
    const orderedIds = nodes
      .map(function (n) {
        nodeMap[n.id] = n;
        return n.id;
      })
      .sort(function (a, b) {
        return a.localeCompare(b, undefined, { numeric: true });
      });

    if (!nodeMap[sourceId]) {
      return {
        success: false,
        reachable: false,
        error: 'Source router "' + sourceId + '" does not exist in the network.',
        path: [],
        pathEdges: [],
        totalCost: Infinity,
        hops: 0,
        distances: {},
        previous: {},
        steps: []
      };
    }

    if (!nodeMap[destinationId]) {
      return {
        success: false,
        reachable: false,
        error: 'Destination router "' + destinationId + '" does not exist in the network.',
        path: [],
        pathEdges: [],
        totalCost: Infinity,
        hops: 0,
        distances: {},
        previous: {},
        steps: []
      };
    }

    const { activeNodes, disabledNodes, adjacency } = buildAdjacencyList(nodes, edges);

    // Initialize distance and previous tables for all routers
    const distances = {};
    const previous = {};
    const previousEdge = {};
    for (let i = 0; i < orderedIds.length; i++) {
      const id = orderedIds[i];
      distances[id] = Infinity;
      previous[id] = null;
      previousEdge[id] = null;
    }

    const steps = [];

    // Handle disabled source router
    if (disabledNodes.has(sourceId)) {
      const reason = 'Source router ' + sourceId + ' is currently disabled (offline). Restore ' + sourceId + ' or choose an active source router.';
      steps.push({
        stepNumber: 1,
        type: 'unreachable',
        currentRouter: null,
        neighborRouter: null,
        activeEdgeId: null,
        visited: [],
        unvisited: Array.from(activeNodes).sort(function (a, b) { return a.localeCompare(b, undefined, { numeric: true }); }),
        disabled: Array.from(disabledNodes),
        distances: cloneMap(distances),
        previous: cloneMap(previous),
        updatedRouter: null,
        updateDetail: null,
        path: [],
        pathEdges: [],
        explanation: reason
      });

      return {
        success: true,
        reachable: false,
        reason: reason,
        path: [],
        pathEdges: [],
        totalCost: Infinity,
        hops: 0,
        distances: distances,
        previous: previous,
        steps: steps
      };
    }

    // Handle disabled destination router
    if (disabledNodes.has(destinationId)) {
      const reason = 'Destination router ' + destinationId + ' is currently disabled (offline). No packet can be delivered until ' + destinationId + ' is restored.';
      distances[sourceId] = 0;
      steps.push({
        stepNumber: 1,
        type: 'unreachable',
        currentRouter: sourceId,
        neighborRouter: null,
        activeEdgeId: null,
        visited: [],
        unvisited: Array.from(activeNodes).sort(function (a, b) { return a.localeCompare(b, undefined, { numeric: true }); }),
        disabled: Array.from(disabledNodes),
        distances: cloneMap(distances),
        previous: cloneMap(previous),
        updatedRouter: null,
        updateDetail: null,
        path: [],
        pathEdges: [],
        explanation: reason
      });

      return {
        success: true,
        reachable: false,
        reason: reason,
        path: [],
        pathEdges: [],
        totalCost: Infinity,
        hops: 0,
        distances: distances,
        previous: previous,
        steps: steps
      };
    }

    // Step 1 & 2: Set source distance to 0, all other distances to Infinity
    distances[sourceId] = 0;

    const visited = [];
    const visitedSet = new Set();
    const unvisitedSet = new Set(activeNodes);

    function getUnvisitedSorted() {
      return Array.from(unvisitedSet).sort(function (a, b) {
        return a.localeCompare(b, undefined, { numeric: true });
      });
    }

    function recordStep(payload) {
      steps.push({
        stepNumber: steps.length + 1,
        type: payload.type,
        currentRouter: payload.currentRouter || null,
        neighborRouter: payload.neighborRouter || null,
        activeEdgeId: payload.activeEdgeId || null,
        visited: visited.slice(),
        unvisited: getUnvisitedSorted(),
        disabled: Array.from(disabledNodes),
        distances: cloneMap(distances),
        previous: cloneMap(previous),
        updatedRouter: payload.updatedRouter || null,
        updateDetail: payload.updateDetail || null,
        path: payload.path ? payload.path.slice() : [],
        pathEdges: payload.pathEdges ? payload.pathEdges.slice() : [],
        explanation: payload.explanation
      });
    }

    // Initial state snapshot
    recordStep({
      type: 'init',
      currentRouter: sourceId,
      explanation:
        'Initialize Dijkstra\'s algorithm: set source router ' + sourceId +
        ' distance to 0 and all other active routers to ∞ (infinity). Every active router starts in the unvisited set.'
    });

    // Edge case: source equals destination
    if (sourceId === destinationId) {
      visited.push(sourceId);
      visitedSet.add(sourceId);
      unvisitedSet.delete(sourceId);

      recordStep({
        type: 'complete',
        currentRouter: sourceId,
        path: [sourceId],
        pathEdges: [],
        explanation:
          'Source and destination are the same router (' + sourceId +
          '). Shortest path cost is 0 with 0 hops.'
      });

      return {
        success: true,
        reachable: true,
        reason: 'Source and destination are identical.',
        path: [sourceId],
        pathEdges: [],
        totalCost: 0,
        hops: 0,
        distances: distances,
        previous: previous,
        steps: steps
      };
    }

    // Main Dijkstra loop
    while (unvisitedSet.size > 0) {
      // Step 4: Select unvisited router with the smallest tentative distance
      let currentId = null;
      let smallestDistance = Infinity;

      const candidates = getUnvisitedSorted();
      for (let i = 0; i < candidates.length; i++) {
        const candidateId = candidates[i];
        if (distances[candidateId] < smallestDistance) {
          smallestDistance = distances[candidateId];
          currentId = candidateId;
        }
      }

      // If no unvisited router has a finite distance, remaining routers are unreachable
      if (currentId === null || smallestDistance === Infinity) {
        const reason =
          'No remaining unvisited routers are reachable from ' + sourceId +
          '. Destination router ' + destinationId + ' cannot be reached (network is disconnected or all paths have failed).';

        recordStep({
          type: 'unreachable',
          currentRouter: null,
          explanation: reason
        });

        return {
          success: true,
          reachable: false,
          reason: reason,
          path: [],
          pathEdges: [],
          totalCost: Infinity,
          hops: 0,
          distances: distances,
          previous: previous,
          steps: steps
        };
      }

      // Check if we have reached the destination with its guaranteed optimal distance
      if (currentId === destinationId) {
        unvisitedSet.delete(currentId);
        visitedSet.add(currentId);
        visited.push(currentId);

        const resultPath = reconstructPath(sourceId, destinationId, previous, previousEdge);

        recordStep({
          type: 'complete',
          currentRouter: currentId,
          path: resultPath.path,
          pathEdges: resultPath.pathEdges,
          explanation:
            'Selected destination router ' + destinationId + ' with the smallest unvisited distance (' +
            distances[destinationId] + '). Because all link costs are non-negative, no shorter route can exist. ' +
            'Optimal path: ' + resultPath.path.join(' → ') + ' (Total Cost: ' + distances[destinationId] +
            ', Hops: ' + Math.max(0, resultPath.path.length - 1) + ').'
        });

        return {
          success: true,
          reachable: true,
          reason: 'Shortest path found successfully.',
          path: resultPath.path,
          pathEdges: resultPath.pathEdges,
          totalCost: distances[destinationId],
          hops: Math.max(0, resultPath.path.length - 1),
          distances: distances,
          previous: previous,
          steps: steps
        };
      }

      // Select currentId to explore its neighbors
      recordStep({
        type: 'select',
        currentRouter: currentId,
        explanation:
          'Select unvisited router ' + currentId + ' because it has the smallest tentative distance (' +
          distances[currentId] + '). Now check all of its active unvisited neighbors.'
      });

      const neighbors = adjacency[currentId] || [];
      let unvisitedNeighborCount = 0;

      // Step 5 & 6: Examine each neighbor and relax edges
      for (let i = 0; i < neighbors.length; i++) {
        const link = neighbors[i];
        if (visitedSet.has(link.neighbor)) {
          continue;
        }
        unvisitedNeighborCount++;

        const currentDistToNeighbor = distances[link.neighbor];
        const candidateDist = distances[currentId] + link.weight;

        if (candidateDist < currentDistToNeighbor) {
          distances[link.neighbor] = candidateDist;
          previous[link.neighbor] = currentId;
          previousEdge[link.neighbor] = link.edgeId;

          recordStep({
            type: 'relax',
            currentRouter: currentId,
            neighborRouter: link.neighbor,
            activeEdgeId: link.edgeId,
            updatedRouter: link.neighbor,
            updateDetail: {
              router: link.neighbor,
              oldDist: currentDistToNeighbor,
              newDist: candidateDist,
              via: currentId,
              linkWeight: link.weight
            },
            explanation:
              'Check link ' + currentId + ' ↔ ' + link.neighbor + ' (cost ' + link.weight + '): ' +
              'new cost = ' + distances[currentId] + ' + ' + link.weight + ' = ' + candidateDist +
              ', which is less than current distance (' + formatDist(currentDistToNeighbor) + '). ' +
              'Update ' + link.neighbor + ' distance to ' + candidateDist + ' and set previous router to ' + currentId + '.'
          });
        } else {
          recordStep({
            type: 'no_update',
            currentRouter: currentId,
            neighborRouter: link.neighbor,
            activeEdgeId: link.edgeId,
            explanation:
              'Check link ' + currentId + ' ↔ ' + link.neighbor + ' (cost ' + link.weight + '): ' +
              'path cost = ' + distances[currentId] + ' + ' + link.weight + ' = ' + candidateDist +
              ', which is not better than existing distance ' + formatDist(currentDistToNeighbor) +
              '. Keep ' + link.neighbor + ' unchanged.'
          });
        }
      }

      // Mark currentId as visited (its shortest distance from source is now finalized)
      unvisitedSet.delete(currentId);
      visitedSet.add(currentId);
      visited.push(currentId);

      recordStep({
        type: 'mark_visited',
        currentRouter: currentId,
        explanation:
          (unvisitedNeighborCount === 0
            ? 'Router ' + currentId + ' has no unvisited active neighbors. '
            : 'Finished checking all unvisited neighbors of ' + currentId + '. ') +
          'Mark ' + currentId + ' as visited (finalized shortest cost from ' + sourceId + ' is ' + distances[currentId] + ').'
      });
    }

    // Fallback if destination was never reached
    const fallbackReason =
      'Destination router ' + destinationId + ' is unreachable from ' + sourceId + '.';
    recordStep({
      type: 'unreachable',
      currentRouter: null,
      explanation: fallbackReason
    });

    return {
      success: true,
      reachable: false,
      reason: fallbackReason,
      path: [],
      pathEdges: [],
      totalCost: Infinity,
      hops: 0,
      distances: distances,
      previous: previous,
      steps: steps
    };
  }

  const DijkstraEngine = {
    runDijkstra: runDijkstra,
    validateGraph: validateGraph,
    formatDist: formatDist
  };

  // Export for both browser (<script>) and Node.js (unit tests)
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = DijkstraEngine;
  }
  if (globalScope) {
    globalScope.DijkstraEngine = DijkstraEngine;
  }
})(typeof window !== 'undefined' ? window : globalThis);

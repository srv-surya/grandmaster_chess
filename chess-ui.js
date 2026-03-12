/* ================================================================
   Grandmaster Chess UI
   Board rendering, piece display, click interactions,
   move highlighting, and promotion dialog.
   ================================================================ */
var ChessUI = (function() {
  var boardEl, selectedSquare = -1, highlightedMoves = [], lastMove = null, animating = false;
  var onMoveCallback = null, flipped = false;
  var PIECE_HTML = {};

  function buildPieceHTML() {
    var E = ChessEngine;
    var types = [E.PAWN, E.KNIGHT, E.BISHOP, E.ROOK, E.QUEEN, E.KING];
    for (var i = 0; i < types.length; i++) {
      var t = types[i];
      PIECE_HTML[E.WHITE|t] = '<span class="piece white-piece">' + E.PIECE_SYMBOLS[E.WHITE|t] + '</span>';
      PIECE_HTML[E.BLACK|t] = '<span class="piece black-piece">' + E.PIECE_SYMBOLS[E.BLACK|t] + '</span>';
    }
  }

  function init(container, moveCallback) {
    boardEl = container; onMoveCallback = moveCallback; buildPieceHTML();
  }

  function render(gameState, legalMoves) {
    boardEl.innerHTML = '';
    var board = gameState.board;
    var rankLabels = document.createElement('div'); rankLabels.className = 'rank-labels';
    var ranks = flipped ? '12345678' : '87654321';
    for (var i = 0; i < 8; i++) { var s = document.createElement('span'); s.textContent = ranks[i]; rankLabels.appendChild(s); }
    var fileLabels = document.createElement('div'); fileLabels.className = 'file-labels';
    var files = flipped ? 'hgfedcba' : 'abcdefgh';
    for (var i = 0; i < 8; i++) { var s = document.createElement('span'); s.textContent = files[i]; fileLabels.appendChild(s); }
    var boardGrid = document.createElement('div'); boardGrid.className = 'board-grid';

    var kingSq = -1;
    if (ChessEngine.sqAttacked(board, ChessEngine.findKing(board, gameState.turn), ChessEngine.opponent(gameState.turn)))
      kingSq = ChessEngine.findKing(board, gameState.turn);

    for (var di = 0; di < 64; di++) {
      var ai = flipped ? 63 - di : di;
      var row = ai >> 3, col = ai & 7;
      var sq = document.createElement('div');
      sq.className = 'square ' + ((row + col) % 2 === 0 ? 'light' : 'dark');
      sq.setAttribute('data-index', ai);
      if (lastMove && (ai === lastMove.f || ai === lastMove.t)) sq.classList.add('last-move');
      if (ai === selectedSquare) sq.classList.add('selected');
      if (ai === kingSq) sq.classList.add('in-check');

      var isTarget = false, isCapTarget = false;
      for (var m = 0; m < highlightedMoves.length; m++) {
        if (highlightedMoves[m].t === ai) { isTarget = true; if (board[ai]) isCapTarget = true; break; }
      }
      if (isTarget) {
        if (isCapTarget) sq.classList.add('capture-target');
        else { var dot = document.createElement('div'); dot.className = 'move-dot'; sq.appendChild(dot); }
      }
      if (board[ai]) {
        var pc = document.createElement('div'); pc.className = 'piece-container'; pc.innerHTML = PIECE_HTML[board[ai]]; sq.appendChild(pc);
      }
      (function(idx) { sq.addEventListener('click', function() { handleClick(idx, gameState, legalMoves); }); })(ai);
      boardGrid.appendChild(sq);
    }
    boardEl.appendChild(rankLabels); boardEl.appendChild(boardGrid); boardEl.appendChild(fileLabels);
  }

  function handleClick(sq, gameState, legalMoves) {
    if (animating) return;
    var board = gameState.board, turn = gameState.turn;
    if (selectedSquare === -1) {
      if (board[sq] && ChessEngine.pieceColor(board[sq]) === turn) {
        selectedSquare = sq; highlightedMoves = [];
        for (var i = 0; i < legalMoves.length; i++) if (legalMoves[i].f === sq) highlightedMoves.push(legalMoves[i]);
        if (onMoveCallback) onMoveCallback(null);
      }
    } else {
      var move = null;
      for (var i = 0; i < highlightedMoves.length; i++) { if (highlightedMoves[i].t === sq) { move = highlightedMoves[i]; break; } }
      if (move) {
        if (move.p) {
          showPromoDialog(turn, sq, function(promoType) {
            var pm = null;
            for (var i = 0; i < highlightedMoves.length; i++) {
              if (highlightedMoves[i].t === sq && highlightedMoves[i].p === promoType) { pm = highlightedMoves[i]; break; }
            }
            if (pm) { selectedSquare = -1; highlightedMoves = []; lastMove = pm; if (onMoveCallback) onMoveCallback(pm); }
          });
          return;
        }
        selectedSquare = -1; highlightedMoves = []; lastMove = move;
        if (onMoveCallback) onMoveCallback(move);
      } else if (board[sq] && ChessEngine.pieceColor(board[sq]) === turn) {
        selectedSquare = sq; highlightedMoves = [];
        for (var i = 0; i < legalMoves.length; i++) if (legalMoves[i].f === sq) highlightedMoves.push(legalMoves[i]);
        if (onMoveCallback) onMoveCallback(null);
      } else {
        selectedSquare = -1; highlightedMoves = []; if (onMoveCallback) onMoveCallback(null);
      }
    }
  }

  function showPromoDialog(color, targetSq, callback) {
    var overlay = document.createElement('div'); overlay.className = 'promo-overlay';
    var dialog = document.createElement('div'); dialog.className = 'promo-dialog';
    var pieces = [ChessEngine.QUEEN, ChessEngine.ROOK, ChessEngine.BISHOP, ChessEngine.KNIGHT];
    for (var i = 0; i < pieces.length; i++) {
      (function(p) {
        var btn = document.createElement('button'); btn.className = 'promo-btn';
        btn.innerHTML = PIECE_HTML[color | p];
        btn.addEventListener('click', function() { overlay.remove(); callback(p); });
        dialog.appendChild(btn);
      })(pieces[i]);
    }
    overlay.appendChild(dialog);
    overlay.addEventListener('click', function(e) { if (e.target === overlay) overlay.remove(); });
    document.body.appendChild(overlay);
  }

  function setLastMove(m) { lastMove = m; }
  function clearSelection() { selectedSquare = -1; highlightedMoves = []; }
  function flipBoard() { flipped = !flipped; }
  function setAnimating(v) { animating = v; }

  return { init:init, render:render, setLastMove:setLastMove, clearSelection:clearSelection, flipBoard:flipBoard, setAnimating:setAnimating };
})();

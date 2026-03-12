/* ================================================================
   Grandmaster Chess — Game Controller
   Game loop, AI scheduling, state management, undo, sound,
   move list, captured pieces, eval bar, game-over detection.
   ================================================================ */
var ChessGame = (function() {
  var gameState, legalMoves, gameMode = 'ai_black', aiDepth = 3, gameOver = false, thinkingAI = false;

  function init() {
    ChessUI.init(document.getElementById('chess-board'), handleMove);
    gameState = ChessEngine.createGameState();
    legalMoves = ChessEngine.getLegalMoves(gameState);
    gameOver = false;
    renderAll(); updateStatus(); updateMoveList(); updateCaptured(); updateEvalBar();
    bindControls();
  }

  function handleMove(move) {
    if (gameOver || thinkingAI) return;
    if (!move) { renderAll(); return; }
    gameState = ChessEngine.makeMove(gameState, move);
    legalMoves = ChessEngine.getLegalMoves(gameState);
    ChessUI.setLastMove(move); ChessUI.clearSelection();
    playSound(move.x ? 'capture' : 'move');
    renderAll(); updateStatus(); updateMoveList(); updateCaptured(); updateEvalBar();
    var status = ChessEngine.getGameStatus(gameState);
    if (status.over) { gameOver = true; showGameOver(status); return; }
    if (shouldAIMove()) setTimeout(makeAIMove, 200);
  }

  function shouldAIMove() {
    if (gameMode === 'pvp') return false;
    if (gameMode === 'ai_black' && gameState.turn === ChessEngine.BLACK) return true;
    if (gameMode === 'ai_white' && gameState.turn === ChessEngine.WHITE) return true;
    return false;
  }

  function makeAIMove() {
    if (gameOver) return;
    thinkingAI = true; showThinking(true); ChessUI.setAnimating(true);
    setTimeout(function() {
      var best = ChessEngine.getBestMove(gameState, aiDepth);
      if (best) {
        gameState = ChessEngine.makeMove(gameState, best);
        legalMoves = ChessEngine.getLegalMoves(gameState);
        ChessUI.setLastMove(best);
        playSound(best.x ? 'capture' : 'move');
      }
      thinkingAI = false; showThinking(false); ChessUI.setAnimating(false);
      renderAll(); updateStatus(); updateMoveList(); updateCaptured(); updateEvalBar();
      var status = ChessEngine.getGameStatus(gameState);
      if (status.over) { gameOver = true; showGameOver(status); }
    }, 50);
  }

  function renderAll() { ChessUI.render(gameState, legalMoves); }

  function updateStatus() {
    var el = document.getElementById('game-status');
    var status = ChessEngine.getGameStatus(gameState);
    if (status.over) {
      if (status.reason === 'checkmate')
        el.textContent = status.result === 'white_wins' ? 'White wins by checkmate!' : 'Black wins by checkmate!';
      else el.textContent = 'Draw \u2014 ' + status.reason.replace('_', ' ');
      el.classList.add('game-over-status');
    } else {
      var name = gameState.turn === ChessEngine.WHITE ? 'White' : 'Black';
      el.textContent = status.inCheck ? name + ' is in check!' : name + ' to move';
      el.classList.remove('game-over-status');
    }
    var wd = document.querySelector('.white-dot'), bd = document.querySelector('.black-dot');
    if (wd) { if (gameState.turn===ChessEngine.WHITE) wd.classList.add('active'); else wd.classList.remove('active'); }
    if (bd) { if (gameState.turn===ChessEngine.BLACK) bd.classList.add('active'); else bd.classList.remove('active'); }
  }

  function updateMoveList() {
    var el = document.getElementById('move-list'); if (!el) return;
    el.innerHTML = '';
    var h = gameState.moveHistory;
    if (h.length === 0) { el.innerHTML = '<div class="move-list-empty">No moves yet</div>'; return; }
    for (var i = 0; i < h.length; i += 2) {
      var row = document.createElement('div'); row.className = 'move-row';
      var num = document.createElement('span'); num.className = 'move-num'; num.textContent = (Math.floor(i/2)+1) + '.';
      var wm = document.createElement('span'); wm.className = 'move-notation'; wm.textContent = h[i].notation; wm.setAttribute('data-idx', i);
      row.appendChild(num); row.appendChild(wm);
      if (i+1 < h.length) {
        var bm = document.createElement('span'); bm.className = 'move-notation'; bm.textContent = h[i+1].notation; bm.setAttribute('data-idx', i+1);
        row.appendChild(bm);
      }
      el.appendChild(row);
    }
    var last = el.querySelector('[data-idx="' + (h.length-1) + '"]');
    if (last) last.classList.add('active');
    el.scrollTop = el.scrollHeight;
  }

  function updateCaptured() {
    var wEl = document.getElementById('white-captured'), bEl = document.getElementById('black-captured');
    if (!wEl || !bEl) return;
    var wCap = gameState.capturedPieces[ChessEngine.WHITE].slice().sort(function(a,b) { return ChessEngine.pieceType(b)-ChessEngine.pieceType(a); });
    var bCap = gameState.capturedPieces[ChessEngine.BLACK].slice().sort(function(a,b) { return ChessEngine.pieceType(b)-ChessEngine.pieceType(a); });
    var wHtml = '', bHtml = '';
    for (var i = 0; i < wCap.length; i++) wHtml += '<span class="captured-piece">' + ChessEngine.UNICODE_PIECES[wCap[i]] + '</span>';
    for (var i = 0; i < bCap.length; i++) bHtml += '<span class="captured-piece">' + ChessEngine.UNICODE_PIECES[bCap[i]] + '</span>';
    wEl.innerHTML = wHtml; bEl.innerHTML = bHtml;
  }

  function updateEvalBar() {
    var bar = document.getElementById('eval-bar-fill'), txt = document.getElementById('eval-text');
    if (!bar) return;
    var whiteEval = ChessEngine.evaluate(gameState.board, ChessEngine.WHITE);
    var clamped = Math.max(-2000, Math.min(2000, whiteEval));
    bar.style.height = (50 + (clamped / 2000) * 50) + '%';
    if (txt) { var d = (whiteEval / 100).toFixed(1); txt.textContent = whiteEval >= 0 ? '+' + d : d; }
  }

  function showThinking(show) {
    var el = document.getElementById('ai-thinking');
    if (el) el.style.display = show ? 'flex' : 'none';
  }

  function showGameOver(status) {
    var overlay = document.createElement('div'); overlay.className = 'game-over-overlay';
    var reasons = {checkmate:'by Checkmate', stalemate:'by Stalemate', fifty_move:'by 50-Move Rule', repetition:'by Threefold Repetition', insufficient_material:'by Insufficient Material'};
    var resultText = status.result === 'white_wins' ? 'White Wins!' : status.result === 'black_wins' ? 'Black Wins!' : 'Draw!';
    overlay.innerHTML =
      '<div class="game-over-modal"><div class="game-over-icon">' + (status.result==='draw'?'\u00BD':'\u265A') + '</div>' +
      '<h2>' + resultText + '</h2><p class="game-over-reason">' + (reasons[status.reason]||status.reason) + '</p>' +
      '<button class="btn-primary" id="game-over-btn">New Game</button></div>';
    document.body.appendChild(overlay);
    setTimeout(function() { overlay.classList.add('visible'); }, 10);
    document.getElementById('game-over-btn').addEventListener('click', function() { overlay.remove(); restart(); });
  }

  function playSound(type) {
    try {
      var ctx = new (window.AudioContext || window.webkitAudioContext)();
      var osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination); gain.gain.value = 0.08;
      if (type==='capture') { osc.frequency.value=200; osc.type='triangle'; } else { osc.frequency.value=400; osc.type='sine'; }
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime+0.12);
      osc.start(); osc.stop(ctx.currentTime+0.12);
    } catch(e) {}
  }

  function bindControls() {
    document.getElementById('btn-new-game').addEventListener('click', restart);
    document.getElementById('btn-flip').addEventListener('click', function() { ChessUI.flipBoard(); renderAll(); });
    document.getElementById('game-mode').addEventListener('change', function(e) { gameMode = e.target.value; restart(); });
    document.getElementById('ai-depth').addEventListener('change', function(e) { aiDepth = parseInt(e.target.value); });
    document.getElementById('btn-undo').addEventListener('click', undoMove);
  }

  function undoMove() {
    if (gameState.moveHistory.length === 0 || gameOver) return;
    var count = gameMode === 'pvp' ? 1 : 2;
    var targetLen = Math.max(0, gameState.moveHistory.length - count);
    var movesToReplay = gameState.moveHistory.slice(0, targetLen);
    var temp = ChessEngine.createGameState();
    for (var i = 0; i < movesToReplay.length; i++) temp = ChessEngine.makeMove(temp, movesToReplay[i]);
    gameState = temp;
    legalMoves = ChessEngine.getLegalMoves(gameState);
    ChessUI.clearSelection();
    ChessUI.setLastMove(movesToReplay.length > 0 ? movesToReplay[movesToReplay.length-1] : null);
    renderAll(); updateStatus(); updateMoveList(); updateCaptured(); updateEvalBar();
  }

  function restart() {
    gameState = ChessEngine.createGameState();
    legalMoves = ChessEngine.getLegalMoves(gameState);
    gameOver = false; thinkingAI = false;
    ChessUI.clearSelection(); ChessUI.setLastMove(null); showThinking(false);
    renderAll(); updateStatus(); updateMoveList(); updateCaptured(); updateEvalBar();
    if (shouldAIMove()) setTimeout(makeAIMove, 500);
  }

  return { init:init, restart:restart };
})();

document.addEventListener('DOMContentLoaded', function() { ChessGame.init(); });

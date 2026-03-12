/* ================================================================
   Grandmaster Chess Engine v2.0
   Core: Board representation, move generation, validation,
         evaluation, and minimax search with alpha-beta pruning.
   ================================================================ */
var ChessEngine = (function() {
  var EMPTY = 0;
  var PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
  var WHITE = 8, BLACK = 16;

  var PIECE_SYMBOLS = {};
  PIECE_SYMBOLS[WHITE|PAWN]='♙'; PIECE_SYMBOLS[WHITE|KNIGHT]='♘'; PIECE_SYMBOLS[WHITE|BISHOP]='♗';
  PIECE_SYMBOLS[WHITE|ROOK]='♖'; PIECE_SYMBOLS[WHITE|QUEEN]='♕'; PIECE_SYMBOLS[WHITE|KING]='♔';
  PIECE_SYMBOLS[BLACK|PAWN]='♟'; PIECE_SYMBOLS[BLACK|KNIGHT]='♞'; PIECE_SYMBOLS[BLACK|BISHOP]='♝';
  PIECE_SYMBOLS[BLACK|ROOK]='♜'; PIECE_SYMBOLS[BLACK|QUEEN]='♛'; PIECE_SYMBOLS[BLACK|KING]='♚';
  var UNICODE_PIECES = {};
  for (var k in PIECE_SYMBOLS) UNICODE_PIECES[k] = PIECE_SYMBOLS[k];

  /* ---- Piece Values ---- */
  var PIECE_VALUES = {};
  PIECE_VALUES[PAWN]=100; PIECE_VALUES[KNIGHT]=320; PIECE_VALUES[BISHOP]=330;
  PIECE_VALUES[ROOK]=500; PIECE_VALUES[QUEEN]=900; PIECE_VALUES[KING]=20000;

  /* ---- Piece-Square Tables ---- */
  var PST = {};
  PST[PAWN] = [0,0,0,0,0,0,0,0,50,50,50,50,50,50,50,50,10,10,20,30,30,20,10,10,5,5,10,25,25,10,5,5,0,0,0,20,20,0,0,0,5,-5,-10,0,0,-10,-5,5,5,10,10,-20,-20,10,10,5,0,0,0,0,0,0,0,0];
  PST[KNIGHT] = [-50,-40,-30,-30,-30,-30,-40,-50,-40,-20,0,0,0,0,-20,-40,-30,0,10,15,15,10,0,-30,-30,5,15,20,20,15,5,-30,-30,0,15,20,20,15,0,-30,-30,5,10,15,15,10,5,-30,-40,-20,0,5,5,0,-20,-40,-50,-40,-30,-30,-30,-30,-40,-50];
  PST[BISHOP] = [-20,-10,-10,-10,-10,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,10,10,10,10,0,-10,-10,5,5,10,10,5,5,-10,-10,0,10,10,10,10,0,-10,-10,10,10,10,10,10,10,-10,-10,5,0,0,0,0,5,-10,-20,-10,-10,-10,-10,-10,-10,-20];
  PST[ROOK] = [0,0,0,0,0,0,0,0,5,10,10,10,10,10,10,5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,0,0,0,5,5,0,0,0];
  PST[QUEEN] = [-20,-10,-10,-5,-5,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,5,5,5,0,-10,-5,0,5,5,5,5,0,-5,0,0,5,5,5,5,0,-5,-10,5,5,5,5,5,0,-10,-10,0,5,0,0,0,0,-10,-20,-10,-10,-5,-5,-10,-10,-20];
  PST[KING] = [-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-20,-30,-30,-40,-40,-30,-30,-20,-10,-20,-20,-20,-20,-20,-20,-10,20,20,0,0,0,0,20,20,20,30,10,0,0,10,30,20];

  /* ---- Direction Vectors ---- */
  var KNIGHT_DIRS = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
  var KING_DIRS = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
  var BISHOP_DIRS = [[-1,-1],[-1,1],[1,-1],[1,1]];
  var ROOK_DIRS = [[-1,0],[1,0],[0,-1],[0,1]];
  var QUEEN_DIRS = [[-1,-1],[-1,1],[1,-1],[1,1],[-1,0],[1,0],[0,-1],[0,1]];

  /* ---- Board Setup ---- */
  function createInitialBoard() {
    var board = [];
    for (var i = 0; i < 64; i++) board[i] = EMPTY;
    var back = [ROOK, KNIGHT, BISHOP, QUEEN, KING, BISHOP, KNIGHT, ROOK];
    for (var i = 0; i < 8; i++) {
      board[i] = BLACK | back[i];
      board[8+i] = BLACK | PAWN;
      board[48+i] = WHITE | PAWN;
      board[56+i] = WHITE | back[i];
    }
    return board;
  }

  function createGameState() {
    return {
      board: createInitialBoard(), turn: WHITE,
      castling: {wK:true,wQ:true,bK:true,bQ:true},
      enPassant: -1, halfMoveClock: 0, fullMoveNumber: 1,
      moveHistory: [], positionHistory: [],
      capturedPieces: {8:[],16:[]}
    };
  }

  /* ---- Helpers ---- */
  function pieceColor(p) { return p & 24; }
  function pieceType(p) { return p & 7; }
  function opponent(c) { return c === WHITE ? BLACK : WHITE; }
  function inBounds(r, c) { return (r & 7) === r && (c & 7) === c; }
  function algebraic(sq) { return 'abcdefgh'[sq % 8] + (8 - (sq >> 3)); }

  function getDirs(type) {
    if (type===KNIGHT) return KNIGHT_DIRS;
    if (type===KING) return KING_DIRS;
    if (type===BISHOP) return BISHOP_DIRS;
    if (type===ROOK) return ROOK_DIRS;
    if (type===QUEEN) return QUEEN_DIRS;
    return [];
  }

  /* ---- Pseudo-Legal Move Generation ---- */
  function generatePseudoLegalMoves(board, turn, castling, enPassant) {
    var moves = [];
    for (var sq = 0; sq < 64; sq++) {
      var piece = board[sq];
      if (!piece || pieceColor(piece) !== turn) continue;
      var type = pieceType(piece);
      var r = sq >> 3, c = sq & 7;

      if (type === PAWN) {
        var dir = turn === WHITE ? -1 : 1;
        var startRow = turn === WHITE ? 6 : 1;
        var promoRow = turn === WHITE ? 0 : 7;
        var nr = r+dir;
        var fwd = (nr << 3) | c;
        if (board[fwd] === EMPTY) {
          if (nr === promoRow) {
            moves.push({f:sq,t:fwd,p:QUEEN}); moves.push({f:sq,t:fwd,p:ROOK});
            moves.push({f:sq,t:fwd,p:BISHOP}); moves.push({f:sq,t:fwd,p:KNIGHT});
          } else {
            moves.push({f:sq,t:fwd});
            if (r === startRow) {
              var dbl = ((r+2*dir) << 3) | c;
              if (board[dbl] === EMPTY) moves.push({f:sq,t:dbl,dp:1});
            }
          }
        }
        for (var di = 0; di < 2; di++) {
          var dc = di === 0 ? -1 : 1;
          var nc = c+dc;
          if (nc < 0 || nc > 7) continue;
          var target = (nr << 3) | nc;
          if (board[target] && pieceColor(board[target]) !== turn) {
            if (nr === promoRow) {
              moves.push({f:sq,t:target,p:QUEEN,x:board[target]}); moves.push({f:sq,t:target,p:ROOK,x:board[target]});
              moves.push({f:sq,t:target,p:BISHOP,x:board[target]}); moves.push({f:sq,t:target,p:KNIGHT,x:board[target]});
            } else {
              moves.push({f:sq,t:target,x:board[target]});
            }
          }
          if (target === enPassant) {
            moves.push({f:sq,t:target,ep:1,x:board[(r<<3)|nc]});
          }
        }
      } else if (type === KNIGHT || type === KING) {
        var dirs = getDirs(type);
        for (var d = 0; d < dirs.length; d++) {
          var nr2 = r+dirs[d][0], nc2 = c+dirs[d][1];
          if (!inBounds(nr2,nc2)) continue;
          var tgt = (nr2<<3)|nc2;
          if (board[tgt] && pieceColor(board[tgt]) === turn) continue;
          moves.push({f:sq,t:tgt,x:board[tgt]||0});
        }
      } else {
        var dirs = getDirs(type);
        for (var d = 0; d < dirs.length; d++) {
          var nr2 = r+dirs[d][0], nc2 = c+dirs[d][1];
          while (inBounds(nr2,nc2)) {
            var tgt = (nr2<<3)|nc2;
            if (board[tgt]) {
              if (pieceColor(board[tgt]) !== turn) moves.push({f:sq,t:tgt,x:board[tgt]});
              break;
            }
            moves.push({f:sq,t:tgt});
            nr2 += dirs[d][0]; nc2 += dirs[d][1];
          }
        }
      }
    }

    // Castling
    if (turn === WHITE) {
      if (castling.wK && !board[61] && !board[62] && board[63]===(WHITE|ROOK) && board[60]===(WHITE|KING) &&
          !sqAttacked(board,60,BLACK) && !sqAttacked(board,61,BLACK) && !sqAttacked(board,62,BLACK))
        moves.push({f:60,t:62,cs:'K'});
      if (castling.wQ && !board[59] && !board[58] && !board[57] && board[56]===(WHITE|ROOK) && board[60]===(WHITE|KING) &&
          !sqAttacked(board,60,BLACK) && !sqAttacked(board,59,BLACK) && !sqAttacked(board,58,BLACK))
        moves.push({f:60,t:58,cs:'Q'});
    } else {
      if (castling.bK && !board[5] && !board[6] && board[7]===(BLACK|ROOK) && board[4]===(BLACK|KING) &&
          !sqAttacked(board,4,WHITE) && !sqAttacked(board,5,WHITE) && !sqAttacked(board,6,WHITE))
        moves.push({f:4,t:6,cs:'K'});
      if (castling.bQ && !board[3] && !board[2] && !board[1] && board[0]===(BLACK|ROOK) && board[4]===(BLACK|KING) &&
          !sqAttacked(board,4,WHITE) && !sqAttacked(board,3,WHITE) && !sqAttacked(board,2,WHITE))
        moves.push({f:4,t:2,cs:'Q'});
    }
    return moves;
  }

  /* ---- Square Attack Detection ---- */
  function sqAttacked(board, sq, byColor) {
    var r = sq >> 3, c = sq & 7;
    for (var d = 0; d < 8; d++) {
      var nr = r+KNIGHT_DIRS[d][0], nc = c+KNIGHT_DIRS[d][1];
      if (inBounds(nr,nc)) { var p = board[(nr<<3)|nc]; if (p && pieceColor(p)===byColor && pieceType(p)===KNIGHT) return true; }
    }
    for (var d = 0; d < 8; d++) {
      var nr = r+KING_DIRS[d][0], nc = c+KING_DIRS[d][1];
      if (inBounds(nr,nc)) { var p = board[(nr<<3)|nc]; if (p && pieceColor(p)===byColor && pieceType(p)===KING) return true; }
    }
    var pawnDir = byColor === WHITE ? 1 : -1;
    var pr = r+pawnDir;
    if (inBounds(pr,c-1)) { var p = board[(pr<<3)|(c-1)]; if (p && pieceColor(p)===byColor && pieceType(p)===PAWN) return true; }
    if (inBounds(pr,c+1)) { var p = board[(pr<<3)|(c+1)]; if (p && pieceColor(p)===byColor && pieceType(p)===PAWN) return true; }
    for (var d = 0; d < 8; d++) {
      var dr = QUEEN_DIRS[d][0], dc = QUEEN_DIRS[d][1];
      var nr = r+dr, nc = c+dc;
      while (inBounds(nr,nc)) {
        var p = board[(nr<<3)|nc];
        if (p) {
          if (pieceColor(p)===byColor) {
            var pt = pieceType(p);
            var isDiag = dr!==0 && dc!==0;
            if (pt===QUEEN || (isDiag && pt===BISHOP) || (!isDiag && pt===ROOK)) return true;
          }
          break;
        }
        nr+=dr; nc+=dc;
      }
    }
    return false;
  }

  function findKing(board, color) {
    var target = color|KING;
    for (var i = 0; i < 64; i++) if (board[i] === target) return i;
    return -1;
  }

  /* ---- Fast Move Execution (for AI search — no notation/history) ---- */
  function makeMoveFast(board, turn, castling, enPassant, move) {
    var nb = board.slice();
    var nc = {wK:castling.wK,wQ:castling.wQ,bK:castling.bK,bQ:castling.bQ};
    var nep = -1;
    var piece = nb[move.f];
    var type = pieceType(piece);
    var color = pieceColor(piece);

    nb[move.t] = move.p ? (color | move.p) : piece;
    nb[move.f] = EMPTY;

    if (move.ep) nb[move.t + (color===WHITE ? 8 : -8)] = EMPTY;
    if (move.dp) nep = move.f + (color===WHITE ? -8 : 8);

    if (move.cs) {
      if (move.cs === 'K') {
        var rf = color===WHITE?63:7, rt = color===WHITE?61:5;
        nb[rt] = nb[rf]; nb[rf] = EMPTY;
      } else {
        var rf = color===WHITE?56:0, rt = color===WHITE?59:3;
        nb[rt] = nb[rf]; nb[rf] = EMPTY;
      }
    }

    if (type===KING) { if (color===WHITE){nc.wK=false;nc.wQ=false;}else{nc.bK=false;nc.bQ=false;} }
    if (type===ROOK) { if(move.f===63)nc.wK=false; if(move.f===56)nc.wQ=false; if(move.f===7)nc.bK=false; if(move.f===0)nc.bQ=false; }
    if(move.t===63)nc.wK=false; if(move.t===56)nc.wQ=false; if(move.t===7)nc.bK=false; if(move.t===0)nc.bQ=false;

    return {board:nb, castling:nc, enPassant:nep, turn:opponent(turn)};
  }

  /* ---- Legal Move Generation (for search) ---- */
  function getLegalMovesFast(board, turn, castling, enPassant) {
    var pseudo = generatePseudoLegalMoves(board, turn, castling, enPassant);
    var legal = [];
    for (var i = 0; i < pseudo.length; i++) {
      var ns = makeMoveFast(board, turn, castling, enPassant, pseudo[i]);
      if (!sqAttacked(ns.board, findKing(ns.board, turn), opponent(turn))) legal.push(pseudo[i]);
    }
    return legal;
  }

  /* ---- Full Move Execution (for UI — with notation, history) ---- */
  function makeMove(state, move) {
    var ns = makeMoveFast(state.board, state.turn, state.castling, state.enPassant, move);
    var piece = state.board[move.f];
    var type = pieceType(piece);
    var color = pieceColor(piece);

    var newCaptured8 = state.capturedPieces[8].slice();
    var newCaptured16 = state.capturedPieces[16].slice();
    if (move.x) { if (color===WHITE) newCaptured8.push(move.x); else newCaptured16.push(move.x); }

    var notation = getMoveNotation(state.board, state.turn, state.castling, state.enPassant, move, ns.board);

    return {
      board: ns.board, turn: ns.turn, castling: ns.castling, enPassant: ns.enPassant,
      halfMoveClock: (type===PAWN || move.x) ? 0 : state.halfMoveClock + 1,
      fullMoveNumber: state.fullMoveNumber + (state.turn===BLACK ? 1 : 0),
      moveHistory: state.moveHistory.concat([{f:move.f, t:move.t, notation:notation, piece:piece,
        x:move.x, p:move.p, cs:move.cs, ep:move.ep, dp:move.dp}]),
      positionHistory: state.positionHistory.concat([ns.board.join(',')]),
      capturedPieces: {8:newCaptured8, 16:newCaptured16}
    };
  }

  function getLegalMoves(state) {
    return getLegalMovesFast(state.board, state.turn, state.castling, state.enPassant);
  }

  /* ---- Move Notation ---- */
  var PIECE_LETTERS = {}; PIECE_LETTERS[KNIGHT]='N'; PIECE_LETTERS[BISHOP]='B'; PIECE_LETTERS[ROOK]='R'; PIECE_LETTERS[QUEEN]='Q'; PIECE_LETTERS[KING]='K';
  var PROMO_LETTERS = {}; PROMO_LETTERS[QUEEN]='Q'; PROMO_LETTERS[ROOK]='R'; PROMO_LETTERS[BISHOP]='B'; PROMO_LETTERS[KNIGHT]='N';

  function getMoveNotation(board, turn, castling, enPassant, move, newBoard) {
    var piece = board[move.f];
    var type = pieceType(piece);
    if (move.cs === 'K') return 'O-O';
    if (move.cs === 'Q') return 'O-O-O';
    var n = '';
    if (type !== PAWN) n += PIECE_LETTERS[type];
    if (move.x || move.ep) { if (type===PAWN) n += 'abcdefgh'[move.f & 7]; n += 'x'; }
    n += algebraic(move.t);
    if (move.p) n += '=' + PROMO_LETTERS[move.p];
    var nextTurn = opponent(turn);
    if (sqAttacked(newBoard, findKing(newBoard, nextTurn), turn)) {
      var hasLegal = getLegalMovesFast(newBoard, nextTurn, castling, enPassant).length > 0;
      n += hasLegal ? '+' : '#';
    }
    return n;
  }

  /* ---- Game Status ---- */
  function getGameStatus(state) {
    var legal = getLegalMovesFast(state.board, state.turn, state.castling, state.enPassant);
    if (legal.length === 0) {
      if (sqAttacked(state.board, findKing(state.board, state.turn), opponent(state.turn)))
        return {over:true, result: state.turn===WHITE ? 'black_wins' : 'white_wins', reason:'checkmate'};
      return {over:true, result:'draw', reason:'stalemate'};
    }
    if (state.halfMoveClock >= 100) return {over:true, result:'draw', reason:'fifty_move'};
    var h = state.board.join(',');
    var count = 0;
    for (var i = 0; i < state.positionHistory.length; i++) if (state.positionHistory[i]===h) count++;
    if (count >= 3) return {over:true, result:'draw', reason:'repetition'};
    var wp = [], bp = [];
    for (var i = 0; i < 64; i++) {
      if (state.board[i]) {
        var c = pieceColor(state.board[i]), t = pieceType(state.board[i]);
        if (t!==KING) { if (c===WHITE) wp.push(t); else bp.push(t); }
      }
    }
    if (wp.length===0 && bp.length===0) return {over:true,result:'draw',reason:'insufficient_material'};
    if (wp.length===0 && bp.length===1 && (bp[0]===BISHOP||bp[0]===KNIGHT)) return {over:true,result:'draw',reason:'insufficient_material'};
    if (bp.length===0 && wp.length===1 && (wp[0]===BISHOP||wp[0]===KNIGHT)) return {over:true,result:'draw',reason:'insufficient_material'};
    return {over:false, inCheck: sqAttacked(state.board, findKing(state.board, state.turn), opponent(state.turn))};
  }

  /* ---- Static Evaluation (material + PST) ---- */
  function evaluate(board, turn) {
    var score = 0;
    for (var i = 0; i < 64; i++) {
      var piece = board[i];
      if (!piece) continue;
      var color = pieceColor(piece), type = pieceType(piece);
      var val = PIECE_VALUES[type];
      var row = i >> 3, col = i & 7;
      var pstIdx = color===WHITE ? i : (56 - (row<<3) + col);
      if (color===WHITE) score += val + (PST[type] ? PST[type][pstIdx] : 0);
      else score -= val + (PST[type] ? PST[type][pstIdx] : 0);
    }
    return turn===WHITE ? score : -score;
  }

  /* ---- AI Search (minimax + alpha-beta + move ordering) ---- */
  var searchDeadline = 0;

  function orderMoves(moves, board) {
    for (var i = 0; i < moves.length; i++) {
      var m = moves[i], s = 0;
      if (m.x) s += 10 * PIECE_VALUES[pieceType(m.x)] - PIECE_VALUES[pieceType(board[m.f])];
      if (m.p) s += PIECE_VALUES[m.p];
      m._s = s;
    }
    moves.sort(function(a,b) { return b._s - a._s; });
    return moves;
  }

  function minimax(board, turn, castling, enPassant, depth, alpha, beta) {
    if (depth === 0) return {score: evaluate(board, turn)};
    if (Date.now() > searchDeadline) return {score: evaluate(board, turn), timeout: true};

    var legal = getLegalMovesFast(board, turn, castling, enPassant);
    if (legal.length === 0) {
      if (sqAttacked(board, findKing(board, turn), opponent(turn))) return {score: -99999 - depth};
      return {score: 0};
    }
    orderMoves(legal, board);
    var bestMove = legal[0], bestScore = -Infinity;
    for (var i = 0; i < legal.length; i++) {
      var ns = makeMoveFast(board, turn, castling, enPassant, legal[i]);
      var result = minimax(ns.board, ns.turn, ns.castling, ns.enPassant, depth-1, -beta, -alpha);
      var score = -result.score;
      if (score > bestScore) { bestScore = score; bestMove = legal[i]; }
      alpha = Math.max(alpha, score);
      if (alpha >= beta) break;
      if (result.timeout) return {score: bestScore, move: bestMove, timeout: true};
    }
    return {score: bestScore, move: bestMove};
  }

  function getBestMove(state, depth) {
    depth = depth || 3;
    searchDeadline = Date.now() + 5000;
    return minimax(state.board, state.turn, state.castling, state.enPassant, depth, -Infinity, Infinity).move;
  }

  /* ---- Public API ---- */
  return {
    EMPTY:EMPTY, PAWN:PAWN, KNIGHT:KNIGHT, BISHOP:BISHOP, ROOK:ROOK, QUEEN:QUEEN, KING:KING,
    WHITE:WHITE, BLACK:BLACK, PIECE_SYMBOLS:PIECE_SYMBOLS, UNICODE_PIECES:UNICODE_PIECES,
    createGameState:createGameState, getLegalMoves:getLegalMoves, makeMove:makeMove,
    getGameStatus:getGameStatus, pieceColor:pieceColor, pieceType:pieceType, opponent:opponent,
    findKing:findKing, sqAttacked:sqAttacked, evaluate:evaluate, getBestMove:getBestMove, algebraic:algebraic
  };
})();

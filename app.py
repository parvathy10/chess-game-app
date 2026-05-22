import chess
from flask import Flask, jsonify, render_template, request

app = Flask(__name__, static_folder="static", template_folder="templates")

game = {
    "board": chess.Board(),
    "human_color": chess.WHITE,
    "last_bot_move": None,
}

piece_values = {
    "P": 1,
    "N": 3,
    "B": 3,
    "R": 5,
    "Q": 9,
    "K": 0,
    "p": -1,
    "n": -3,
    "b": -3,
    "r": -5,
    "q": -9,
    "k": 0,
}


def evaluate(position):
    score = 0
    for square in chess.SQUARES:
        piece = position.piece_at(square)
        if piece:
            score += piece_values[piece.symbol()]
    return score


def choose_bot_move(position, bot_color):
    best_score = None
    best_moves = []

    for move in position.legal_moves:
        position.push(move)
        score = evaluate(position)
        position.pop()

        if bot_color == chess.WHITE:
            if best_score is None or score > best_score:
                best_score = score
                best_moves = [move]
            elif score == best_score:
                best_moves.append(move)
        else:
            if best_score is None or score < best_score:
                best_score = score
                best_moves = [move]
            elif score == best_score:
                best_moves.append(move)

    if not best_moves:
        return None
    return best_moves[0]


def create_game_payload():
    board = game["board"]
    if board.is_checkmate():
        result = "checkmate"
    elif board.is_stalemate():
        result = "stalemate"
    elif board.is_insufficient_material():
        result = "draw"
    elif board.can_claim_fifty_moves() or board.can_claim_threefold_repetition():
        result = "draw"
    else:
        result = "playing"

    return {
        "fen": board.fen(),
        "turn": "white" if board.turn == chess.WHITE else "black",
        "human_color": "white" if game["human_color"] == chess.WHITE else "black",
        "bot_color": "black" if game["human_color"] == chess.WHITE else "white",
        "bot_move": game.get("last_bot_move"),
        "status": result,
        "is_game_over": board.is_game_over(),
        "can_castle_kingside_white": board.has_kingside_castling_rights(chess.WHITE),
        "can_castle_queenside_white": board.has_queenside_castling_rights(chess.WHITE),
        "can_castle_kingside_black": board.has_kingside_castling_rights(chess.BLACK),
        "can_castle_queenside_black": board.has_queenside_castling_rights(chess.BLACK),
    }


def bot_move_if_needed():
    board = game["board"]
    if board.is_game_over():
        return
    bot_color = not game["human_color"]
    if board.turn != bot_color:
        return

    move = choose_bot_move(board, bot_color)
    if move:
        board.push(move)
        game["last_bot_move"] = move.uci()
    else:
        game["last_bot_move"] = None


@app.route("/")
def index():
    payload = create_game_payload()
    return render_template(
        "index.html",
        initial_fen=payload["fen"],
        initial_human_color=payload["human_color"],
        initial_bot_color=payload["bot_color"],
        initial_turn=payload["turn"],
        initial_status=payload["status"],
    )


@app.route("/new_game", methods=["POST"])
def new_game():
    data = request.get_json(silent=True) or {}
    color = data.get("human_color", "white")
    game["human_color"] = chess.WHITE if color == "white" else chess.BLACK
    game["board"] = chess.Board()
    game["last_bot_move"] = None
    bot_move_if_needed()
    return jsonify(create_game_payload())


@app.route("/move", methods=["POST"])
def move():
    data = request.get_json(silent=True) or {}
    uci_move = data.get("move", "")
    board = game["board"]

    if board.is_game_over():
        return jsonify({"error": "Game is already over.", "game": create_game_payload()}), 400

    if board.turn != game["human_color"]:
        return jsonify({"error": "It is not your turn.", "game": create_game_payload()}), 400

    try:
        move = chess.Move.from_uci(uci_move)
    except ValueError:
        return jsonify({"error": "Invalid move format.", "game": create_game_payload()}), 400

    if move not in board.legal_moves:
        return jsonify({"error": "Illegal move.", "game": create_game_payload()}), 400

    board.push(move)
    bot_move_if_needed()
    return jsonify(create_game_payload())


if __name__ == "__main__":
    app.run(debug=True, host="127.0.0.1", port=5000)

from pathlib import Path
import webbrowser


if __name__ == "__main__":
    page = Path(__file__).parent / "game" / "index.html"
    webbrowser.open(page.resolve().as_uri())

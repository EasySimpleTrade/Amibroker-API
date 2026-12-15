import csv
import hashlib
import time
from datetime import datetime
from urllib.parse import urlparse, parse_qs

import pyotp
import requests
from playwright.sync_api import sync_playwright

# ==========================================
# CONFIGURATION & FILE PATHS
# ==========================================
LOGIN_FILE = r"R:\FlattradeLogin1.txt"   # Change path as per your requirement
INPUTS_FILE = r"C:\API\Files\FlatTradeInputs 1.csv"   # needs: UserID, Password, TOTPKey, APIKey, APISecret, BrowserShow (yes/no)
AUTH_URL = "https://auth.flattrade.in"
AUTHAPI_URL = "https://authapi.flattrade.in"

CODE_WAIT_SECS = 60

USER_FIELD = "input[placeholder='User ID']"
PASS_FIELD = "input[placeholder='Password']"
TOTP_FIELD = "input[placeholder='OTP / TOTP']"
LOGIN_BTN = "xpath=//button[contains(., 'Log In')]"
ERROR_TEXT = ".v-alert, .v-snackbar__content"   # Vuetify message boxes (used only to explain a failure)


# ==========================================
# COMMON UTILITY FUNCTIONS
# ==========================================

def read_csv_dict(file_path):
    """Reads a key,value CSV file into a dictionary."""
    data = {}
    with open(file_path, mode="r", newline="") as f:
        for row in csv.reader(f):
            if len(row) < 2:
                continue
            data[row[0].strip()] = row[1].strip()
    return data


def dict_to_csv(dictionary, out_file):
    """Writes a dictionary to a key,value CSV file."""
    with open(out_file, mode="w", newline="") as f:
        writer = csv.writer(f)
        for key, value in dictionary.items():
            writer.writerow([key, value])


def get_safe_totp(totp_secret, wait_margin=55):
    """Waits out the last seconds of the minute, then returns a fresh TOTP."""
    while True:
        sec = datetime.now().second
        if sec < wait_margin:
            break
        print(f"Current second = {sec} -> waiting for fresh TOTP window...")
        time.sleep(1)

    code = pyotp.TOTP(totp_secret).now()
    print("Generated Safe TOTP:", code)
    return code


def wait_for_capture(page, captured, timeout):
    """Waits (using Playwright's wait so events fire) until a URL is captured."""
    start = time.time()
    while not captured["url"]:
        if time.time() - start > timeout:
            raise TimeoutError(f"No code received in {timeout} seconds. Page URL: {page.url}")
        page.wait_for_timeout(200)
    return captured["url"]


# ==========================================
# FLATTRADE-SPECIFIC FUNCTIONS
# ==========================================

def is_redirect_with_code(url):
    """
    True for the redirect that carries ?code=... The redirect URL can be anything
    (http://localhost/ or your own site), so only the code= is checked.
    Flattrade's own pages are ignored.
    """
    if not url:
        return False
    parsed = urlparse(url)
    host = (parsed.hostname or "").lower()
    if host.endswith("flattrade.in"):
        return False
    return bool(parse_qs(parsed.query).get("code"))


def start_flattrade_capture(page):
    """Captures the first request / navigation / redirect URL that has code=."""
    captured = {"url": None}

    def check(url):
        if is_redirect_with_code(url) and not captured["url"]:
            captured["url"] = url

    def on_response(response):
        check(response.url)
        try:
            check(response.headers.get("location"))
        except Exception:
            pass

    page.context.on("request", lambda r: check(r.url))
    page.context.on("response", on_response)
    page.on("framenavigated", lambda f: check(f.url))
    return captured


def get_page_message(page):
    """Returns any visible message box text on the page (used to explain a failure)."""
    try:
        boxes = page.locator(ERROR_TEXT)
        for i in range(boxes.count()):
            if boxes.nth(i).is_visible():
                text = " ".join(boxes.nth(i).inner_text().split())
                if text:
                    return text[:300]
    except Exception:
        pass
    return None


def submit_credentials(page, inputs, otp):
    """Fills user id, password, OTP and clicks Log In."""
    page.fill(USER_FIELD, inputs["UserID"])
    page.fill(PASS_FIELD, inputs["Password"])
    page.fill(TOTP_FIELD, otp)
    page.locator(LOGIN_BTN).click(timeout=10000)


def get_request_code(page, inputs):
    """Flattrade browser login. Retries once with a fresh OTP, then gives up with a clear message."""
    login_url = f"{AUTH_URL}/?app_key={inputs['APIKey']}"

    captured = start_flattrade_capture(page)
    page.goto(login_url, wait_until="domcontentloaded")
    page.wait_for_selector(USER_FIELD, state="visible", timeout=30000)
    page.wait_for_timeout(1000)

    url = None
    for attempt in (1, 2):
        submit_credentials(page, inputs, get_safe_totp(inputs["TOTPKey"]))
        print(f"Credentials submitted (attempt {attempt}). Capturing request code...")
        try:
            url = wait_for_capture(page, captured, CODE_WAIT_SECS)
            break
        except TimeoutError as e:
            print(e)
            if attempt == 2 or page.locator(LOGIN_BTN).count() == 0:
                message = get_page_message(page)
                extra = f" Flattrade says: {message}" if message else ""
                raise Exception(f"NO REQUEST CODE RECEIVED after {attempt} attempt(s). "
                                f"Check UserID, Password, TOTPKey, APIKey.{extra} Page URL: {page.url}")
            print("Login form still showing, retrying with a fresh OTP...")

    print("Captured URL:", url)
    code = parse_qs(urlparse(url).query).get("code", [None])[0]
    if not code:
        raise Exception(f"No code found in URL: {url}")
    return code


def generate_access_token(request_code, inputs):
    """Exchanges the request code for the Flattrade token and saves it."""
    api_key = inputs["APIKey"]
    secret_hash = hashlib.sha256((api_key + request_code + inputs["APISecret"]).encode()).hexdigest()

    response = requests.post(
        f"{AUTHAPI_URL}/trade/apitoken",
        json={"api_key": api_key, "request_code": request_code, "api_secret": secret_hash},
        timeout=10,
    )
    print("Raw Response:", response.text)
    res = response.json()

    if res.get("stat") != "Ok" or not res.get("token"):
        raise Exception(f"Token generation failed: {res}. ")
        input("Press Enter to exit ...")

    dict_to_csv({
        "token": res["token"],
        "stat": res.get("stat", ""),
        "emsg": res.get("emsg", ""),
        "date": datetime.now().strftime("%d"),
        "user": inputs["UserID"],
    }, LOGIN_FILE)
    print(f"Logged in successfully, response saved to {LOGIN_FILE}")


# ==========================================
# MAIN
# ==========================================

if __name__ == "__main__":
    try:
        inputs = read_csv_dict(INPUTS_FILE)
        HEADLESS = inputs.get("BrowserShow", "yes").lower() != "yes"

        with sync_playwright() as p:
            browser = p.chromium.launch(headless=HEADLESS, args=["--window-size=1200,900"])
            try:
                page = browser.new_context().new_page()
                request_code = get_request_code(page, inputs)
            finally:
                browser.close()

        generate_access_token(request_code, inputs)
    except Exception as e:
        print(f"\nLOGIN FAILED: {e}")
        input("Press Enter to exit ...")   # keeps the window open when started by double click

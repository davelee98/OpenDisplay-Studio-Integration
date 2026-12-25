"""A new version of a widget converts the options and sources of older dashboards."""

from __future__ import annotations

import json
import logging
from copy import deepcopy
from pathlib import Path
from typing import TYPE_CHECKING, Any

import pytest
from homeassistant.components.media_source import MediaSourceItem

from custom_components.opendisplay_studio.const import DOMAIN, STORAGE_KEY
from custom_components.opendisplay_studio.dashboard_import import Installation
from custom_components.opendisplay_studio.dashboards import validate_dashboard
from custom_components.opendisplay_studio.delivery import async_render_dashboard
from custom_components.opendisplay_studio.fonts import BUNDLED_FONTS
from custom_components.opendisplay_studio.media_source import (
    OpenDisplayStudioMediaSource,
)
from custom_components.opendisplay_studio.primitives import DEFAULT_PRIMITIVES
from custom_components.opendisplay_studio.validation import DashboardValidationError
from custom_components.opendisplay_studio.widget_reload import async_reload_widgets
from custom_components.opendisplay_studio.widgets import (
    BUILTIN_WIDGET_DIRECTORY,
    WidgetRegistry,
)
from custom_components.opendisplay_studio.widgets.manifest import MAX_VERSION_LENGTH
from custom_components.opendisplay_studio.widgets.migrations import version_order

from .test_broken_dashboards import (
    library,
    restart,
    store_records,
    stored,
    stored_records,
)
from .test_dashboard_file_versions import with_items
from .test_items import container, text
from .test_items import dashboard as dashboard_with
from .test_versions import go_back, listed, save
from .test_web_addresses import addresses, new
from .test_widgets import package, widget_item

if TYPE_CHECKING:
    from collections.abc import Callable, Coroutine

    from homeassistant.core import HomeAssistant, ServiceCall

    from custom_components.opendisplay_studio import OpenDisplayStudioData

    type Call = Callable[..., Coroutine[Any, Any, dict[str, Any]]]

MANIFEST = """
api: 1
id: notice
name: Notice
version: {version}
description: Shows a sentence.
icon: mdi:message
layout:
  defaultSize: {{ width: 200, height: 100 }}
  minSize: {{ width: 100, height: 50 }}
sources:
  - key: {source}
    label: About
    selector: {{ entity: {{}} }}
options:
  - section: content
    fields:
      - key: {option}
        label: Sentence
        selector: {{ text: {{}} }}
        default: Nothing new
"""
RENDERER = """
from opendisplay_studio.sdk import text


def render(context):
    about = [pick["id"] for picks in context.sources.values() for pick in picks]
    line = " ".join([*context.options.values(), *about])
    return [text(line, x=context.box.x, y=context.box.y, size=24)]


RENDERER = render
"""
# What each version calls its option and its source.
KEYS = {
    "1.0.0": ("message", "item"),
    "2.0.0": ("headline", "subject"),
    "3.0.0": ("title", "subject"),
}
# Both edit what they get in place, which must never reach a stored dashboard.
TO_2 = """
def to_2_0_0(config):
    options, sources = config["options"], config["sources"]
    if "message" in options:
        options["headline"] = options.pop("message")
    if "item" in sources:
        sources["subject"] = sources.pop("item")
        for pick in sources["subject"]:
            pick["id"] = pick["id"].lower()
    return config
"""
TO_3 = """
def to_3_0_0(config):
    options = config["options"]
    if "headline" in options:
        options["title"] = options.pop("headline") + "!"
    return config
"""
MIGRATIONS = {
    "2.0.0": f'{TO_2}\n\nMIGRATIONS = {{"2.0.0": to_2_0_0}}\n',
    # Written newest first; the order in the file means nothing.
    "3.0.0": f'{TO_2}{TO_3}\n\nMIGRATIONS = {{"3.0.0": to_3_0_0, "2.0.0": to_2_0_0}}\n',
}


# Each migration adds its own version to the sentence. The file lists them unordered.
LEAVING_MARKS = """
def leaving(mark):
    def convert(config):
        config["options"]["title"] += " " + mark
        return config
    return convert


VERSIONS = ("2.10.0", "3.0.0", "2.0.0", "2.9.0")
MIGRATIONS = {version: leaving(version) for version in VERSIONS}
"""
# The first migration returns an object of the package, and the second one edits it.
SHARING = """
CONFIG = {"options": {}, "sources": {"subject": [{"id": "sensor.shared"}]}}


def to_3_0_0(config):
    config["sources"]["subject"][0]["id"] += "+3"
    return config


MIGRATIONS = {"2.0.0": lambda config: CONFIG, "3.0.0": to_3_0_0}
"""


def failing(body: str) -> str:
    """Return a `migrations.py` whose only migration does `body`."""
    return f'def to_2(config):\n    {body}\n\n\nMIGRATIONS = {{"2.0.0": to_2}}\n'


def write_notice(root: Path, version: str, migrations: str | None = None) -> None:
    """Write a version of the widget, with its own migrations unless told others."""
    option, source = KEYS.get(version, KEYS["2.0.0"])
    manifest = MANIFEST.format(version=version, option=option, source=source)
    directory = package(root, "notice", manifest, RENDERER)
    code = MIGRATIONS.get(version) if migrations is None else migrations
    (directory / "migrations.py").unlink(missing_ok=True)
    if code:
        (directory / "migrations.py").write_text(code, encoding="utf-8")


def registry_with(
    root: Path, version: str, migrations: str | None = None
) -> WidgetRegistry:
    write_notice(root, version, migrations)
    return WidgetRegistry.from_directories(BUILTIN_WIDGET_DIRECTORY, root)


def use_selector(directory: Path, selector: str) -> None:
    """Give the option of the installed widget another selector and no default."""
    path = directory / "widget.yml"
    manifest = path.read_text("utf-8").replace(
        "{ text: {} }", f"{{ {selector}: {{}} }}"
    )
    manifest = manifest.replace("default: Nothing new", "optional: true")
    path.write_text(manifest, "utf-8")


async def install(
    hass: HomeAssistant, version: str, migrations: str | None = None
) -> None:
    root = Path(hass.config.path(DOMAIN, "widgets"))
    await hass.async_add_executor_job(write_notice, root, version, migrations)


def notice(version: str = "1.0.0", **options: Any) -> dict[str, Any]:
    """Return an item as `version` of the widget stored it."""
    option, source = KEYS.get(version, KEYS["1.0.0"])
    item = widget_item(
        "notice",
        sources={source: [{"id": "sensor.Door"}]},
        options=options or {option: "Door open"},
    )
    item["widget"]["version"] = version
    return item


def hall(*items: dict[str, Any]) -> dict[str, Any]:
    """Return a stored dashboard with the widget in a container, unless given items."""
    return stored("hall", list(items) or [container("box", [notice()])])


def widget_of(value: dict[str, Any]) -> dict[str, Any]:
    """Return what a dashboard holds for its first widget, at any depth."""
    item = value["items"][0]
    while item["kind"] == "container":
        item = item["children"][0]
    widget: dict[str, Any] = item["widget"]
    return widget


def converted(item: dict[str, Any], registry: WidgetRegistry) -> dict[str, Any]:
    """Return the widget of an item after a check."""
    return widget_of(validate_dashboard(dashboard_with([item]), registry))


def refusal(item: dict[str, Any], registry: WidgetRegistry) -> str:
    with pytest.raises(DashboardValidationError) as raised:
        converted({**item, "name": "notice_7"}, registry)
    return str(raised.value)


def bytes_of(storage: dict[str, Any]) -> str:
    return json.dumps(storage[STORAGE_KEY]["data"]["dashboards"][0])


class TestConverting:
    def test_options_and_sources_get_their_new_form(self, tmp_path: Path) -> None:
        registry = registry_with(tmp_path, "2.0.0")
        assert registry.errors == []

        assert converted(notice(), registry) == {
            "type": "notice",
            "version": "2.0.0",
            "sources": {"subject": [{"id": "sensor.door"}]},
            "options": {"headline": "Door open"},
        }

    def test_the_checked_dashboard_does_not_change_what_was_given(
        self, tmp_path: Path
    ) -> None:
        registry = registry_with(tmp_path, "3.0.0")
        item = notice()
        before = json.dumps(item)

        converted(item, registry)

        assert json.dumps(item) == before

    @pytest.mark.parametrize(
        ("version", "ran"),
        [
            ("1.0.0", ["2.0.0", "2.9.0", "2.10.0", "3.0.0"]),
            ("2.0.0", ["2.9.0", "2.10.0", "3.0.0"]),
            ("2.10.0", ["3.0.0"]),
            ("3.0.0", []),
        ],
        ids=["all", "from the second", "only the last", "none"],
    )
    def test_every_newer_migration_runs_once_oldest_first(
        self, tmp_path: Path, version: str, ran: list[str]
    ) -> None:
        item = notice("3.0.0", title="Ran:")
        item["widget"]["version"] = version

        widget = converted(item, registry_with(tmp_path, "3.0.0", LEAVING_MARKS))

        assert widget["version"] == "3.0.0"
        assert widget["options"]["title"].split() == ["Ran:", *ran]

    def test_each_migration_gets_the_form_that_the_one_before_made(
        self, tmp_path: Path
    ) -> None:
        widget = converted(notice(), registry_with(tmp_path, "3.0.0"))

        assert widget["options"] == {"title": "Door open!"}

    def test_an_item_without_a_version_is_one_of_the_installed_version(
        self, tmp_path: Path
    ) -> None:
        item = notice("3.0.0")
        del item["widget"]["version"]

        widget = converted(item, registry_with(tmp_path, "3.0.0"))

        assert widget["version"] == "3.0.0"
        assert widget["options"] == {"title": "Door open"}

    def test_an_item_whose_version_is_none_is_the_oldest(self, tmp_path: Path) -> None:
        item = notice()
        item["widget"]["version"] = "summer"

        widget = converted(item, registry_with(tmp_path, "3.0.0"))

        assert widget["options"] == {"title": "Door open!"}

    def test_options_that_are_already_new_are_kept(self, tmp_path: Path) -> None:
        # Studio kept the version of an item when its options were saved again.
        item = notice("1.0.0", headline="Door open")

        widget = converted(item, registry_with(tmp_path, "2.0.0"))

        assert widget["options"] == {"headline": "Door open"}

    def test_a_missing_option_takes_the_new_default(self, tmp_path: Path) -> None:
        item = notice()
        item["widget"].update(sources={}, options={})

        widget = converted(item, registry_with(tmp_path, "2.0.0"))

        assert widget["options"] == {"headline": "Nothing new"}
        assert widget["sources"] == {"subject": []}

    def test_a_new_version_without_migrations_is_checked_as_before(
        self, tmp_path: Path
    ) -> None:
        registry = registry_with(tmp_path, "2.0.0", "")

        item = notice()
        item["widget"].update(sources={}, options={"headline": "Hi"})

        assert converted(item, registry)["options"] == {"headline": "Hi"}
        item["widget"]["options"] = {"message": "Hi"}
        assert refusal(item, registry) == (
            "notice_7.widget.options.message is not an option of notice"
        )

    def test_results_do_not_share_what_a_migration_returns(
        self, tmp_path: Path
    ) -> None:
        registry = registry_with(tmp_path, "3.0.0", SHARING)

        first, second = (converted(notice(), registry) for _ in range(2))

        assert first["sources"] == {"subject": [{"id": "sensor.shared+3"}]}
        assert second == first


def test_versions_have_the_order_of_semantic_versions() -> None:
    in_order = [
        "summer",
        "0.9.9",
        "1.0.0-alpha",
        "1.0.0-alpha.1",
        "1.0.0-alpha.beta",
        "1.0.0-beta.2",
        "1.0.0-beta.11",
        "1.0.0",
        "1.2.0",
        "1.10.0",
        "2.0.0-beta",
        "2.0.0",
    ]

    # Alphabetical first, so that the order comes from the key alone.
    assert sorted(sorted(in_order), key=version_order) == in_order


def test_a_migration_to_a_final_version_converts_what_its_beta_stored(
    tmp_path: Path,
) -> None:
    registry = registry_with(tmp_path, "2.0.0")

    widget = converted(notice("2.0.0-beta"), registry)

    assert widget["options"] == {"headline": "Door open"}


class TestNewerThanInstalled:
    def test_options_that_fit_are_accepted(self, tmp_path: Path) -> None:
        item = notice("2.0.0")
        item["widget"]["version"] = "2.5.0"

        widget = converted(item, registry_with(tmp_path, "2.0.0"))

        assert widget["version"] == "2.0.0"
        assert widget["options"] == {"headline": "Door open"}

    def test_options_that_do_not_fit_are_refused_with_the_reason(
        self, tmp_path: Path
    ) -> None:
        message = refusal(notice("3.0.0"), registry_with(tmp_path, "2.0.0"))

        assert message == (
            "notice_7.widget: made with notice 3.0.0, which is newer than the "
            "installed 2.0.0: widget.options.title is not an option of notice"
        )


NOT_CONVERTED = "notice_7.widget: notice was not converted from 1.0.0 to 2.0.0: "
NO_CONFIG = "ValueError: it must return config, with options and sources"
FAILURES = {
    "raises": (
        'raise KeyError("size")',
        "the migration to 2.0.0 failed: KeyError: 'size'",
    ),
    "exits": ("raise SystemExit(3)", "the migration to 2.0.0 failed: SystemExit: 3"),
    # The next three are no `Exception`. A library written in Rust panics with one.
    "interrupts": (
        "raise KeyboardInterrupt",
        "the migration to 2.0.0 failed: KeyboardInterrupt",
    ),
    "cancels": (
        'raise __import__("asyncio").CancelledError',
        "the migration to 2.0.0 failed: CancelledError",
    ),
    "panics": (
        'raise type("Panic", (BaseException,), {})("rust")',
        "the migration to 2.0.0 failed: Panic: rust",
    ),
    "raises an error without a truth value": (
        'raise type("Odd", (Exception,), {"__bool__": lambda self: 1 / 0})("odd")',
        "the migration to 2.0.0 failed: Odd: odd",
    ),
    "late import": (
        "import not_installed_here",
        (
            "the migration to 2.0.0 failed: ModuleNotFoundError: "
            "No module named 'not_installed_here'"
        ),
    ),
    "returns nothing": (
        "config.clear()",
        f"the migration to 2.0.0 failed: {NO_CONFIG}",
    ),
    "loses the sources": (
        'return {"options": {}}',
        f"the migration to 2.0.0 failed: {NO_CONFIG}",
    ),
    "options of a wrong type": (
        'return {"options": [], "sources": {}}',
        f"the migration to 2.0.0 failed: {NO_CONFIG}",
    ),
    "a value that cannot be stored": (
        'return {"options": {"headline": object()}, "sources": {}}',
        (
            "the migration to 2.0.0 failed: TypeError: "
            "Type is not JSON serializable: object"
        ),
    ),
    "an unknown option": (
        'return {"options": {"size": 1}, "sources": {}}',
        "widget.options.size is not an option of notice",
    ),
}


class TestFailing:
    @pytest.mark.parametrize(
        ("value", "selector"),
        [
            (r'"\ud83d"', "text"),
            ("2**70", "number"),
            ('float("nan")', "number"),
        ],
        ids=["half a surrogate pair", "more than 64 bits", "not a number"],
    )
    async def test_what_home_assistant_cannot_send_breaks_only_its_dashboard(
        self,
        hass: HomeAssistant,
        call: Call,
        storage: dict[str, Any],
        value: str,
        selector: str,
    ) -> None:
        original = hall()
        before = json.dumps(original)
        store_records(storage, original, stored("kitchen", [text()]))
        body = f'return {{"options": {{"headline": {value}}}, "sources": {{}}}}'
        await install(hass, "2.0.0", failing(body))
        directory = Path(hass.config.path(DOMAIN, "widgets", "notice"))
        await hass.async_add_executor_job(use_selector, directory, selector)
        await restart(hass)

        for command in ("bootstrap", "reload_widgets"):
            response = await call(command)
            assert response["success"], response
            result = response["result"]
            assert [entry["name"] for entry in result["dashboards"]] == ["Kitchen"]
            [broken] = result["brokenDashboards"]
            assert "the migration to 2.0.0 failed" in broken["error"]
        assert bytes_of(storage) == before

    @pytest.mark.parametrize(
        ("body", "reason"), FAILURES.values(), ids=list(FAILURES.keys())
    )
    async def test_only_its_dashboard_is_broken_until_the_package_is_repaired(
        self,
        hass: HomeAssistant,
        call: Call,
        storage: dict[str, Any],
        body: str,
        reason: str,
    ) -> None:
        original = hall({**notice(), "name": "notice_7"})
        before = json.dumps(original)
        store_records(storage, original, stored("kitchen", [text()]))
        await install(hass, "2.0.0", failing(body))
        await restart(hass)

        names, [broken] = await library(call)

        assert names == ["Kitchen"]
        assert (broken["id"], broken["error"]) == ("hall", NOT_CONVERTED + reason)
        assert (await call("create_dashboard", dashboard=dashboard_with([])))["success"]
        assert bytes_of(storage) == before
        exported = await call("export_broken_dashboard", dashboard_id="hall")
        assert json.dumps(exported["result"]["record"]) == before

        await install(hass, "2.0.0")
        await async_reload_widgets(hass)
        assert (await library(call))[1] == []
        dashboard = hass.data[DOMAIN].dashboards.get("hall")
        assert widget_of(dashboard)["options"] == {"headline": "Door open"}
        assert bytes_of(storage) == before

    def test_the_traceback_is_logged_once(
        self, tmp_path: Path, caplog: pytest.LogCaptureFixture
    ) -> None:
        registry = registry_with(tmp_path, "2.0.0", failing('raise KeyError("size")'))

        for _ in range(3):
            refusal(notice(), registry)

        [record] = [entry for entry in caplog.records if entry.levelno == logging.ERROR]
        assert "Could not convert notice from 1.0.0 to 2.0.0" in record.getMessage()
        assert "migrations.py" in caplog.text

    def test_the_message_names_the_migration_that_failed(self, tmp_path: Path) -> None:
        code = f'{TO_2}\nMIGRATIONS = {{"2.0.0": to_2_0_0, "2.5.0": len, "3.0.0": len}}'

        message = refusal(notice(), registry_with(tmp_path, "3.0.0", code))

        assert "the migration to 2.5.0 failed" in message


class TestLoading:
    def test_a_converted_dashboard_with_the_longest_version_passes_again(
        self, tmp_path: Path
    ) -> None:
        version = "2.0.0-" + "a" * (MAX_VERSION_LENGTH - len("2.0.0-"))
        code = MIGRATIONS["2.0.0"].replace('"2.0.0"', f'"{version}"')
        registry = registry_with(tmp_path, version, code)

        once = validate_dashboard(hall(), registry)

        assert widget_of(once)["version"] == version
        assert widget_of(once)["options"] == {"headline": "Door open"}
        assert validate_dashboard(once, registry) == once

    def test_a_version_too_long_for_a_dashboard_does_not_load(
        self, tmp_path: Path
    ) -> None:
        version = "2.0.0-" + "a" * (MAX_VERSION_LENGTH - len("2.0.0-") + 1)

        registry = registry_with(tmp_path, version)

        [error] = registry.errors
        assert error.message == (
            "notice/widget.yml: version: must have at most 64 characters"
        )
        # Nothing is converted to a version that the next check would refuse.
        kept = validate_dashboard(hall(), registry)
        assert widget_of(kept) == notice()["widget"]
        assert validate_dashboard(kept, registry) == kept

    @pytest.mark.parametrize(
        ("code", "reason"),
        [
            ("OTHER = {}", "must export MIGRATIONS"),
            ("MIGRATIONS = [1]", "must export MIGRATIONS"),
            ('MIGRATIONS = {"1.x": len}', "'1.x' must be a semantic version"),
            ("MIGRATIONS = {2: len}", "2 must be a semantic version"),
            (
                'MIGRATIONS = {"1.0.0-" + "a" * 59: len}',
                "must have at most 64 characters",
            ),
            ('MIGRATIONS = {"2.0.0": "x"}', "2.0.0 must be a function"),
            (
                'MIGRATIONS = {"2.0.1": len}',
                "2.0.1 is newer than the package, which is 2.0.0",
            ),
            ("import not_installed_here", "not_installed_here"),
        ],
    )
    def test_a_package_with_bad_migrations_is_skipped_and_reported(
        self, tmp_path: Path, code: str, reason: str
    ) -> None:
        registry = registry_with(tmp_path, "2.0.0", code)

        [error] = registry.errors
        assert error.folder == "notice"
        assert reason in error.message
        # It counts as missing, so the item keeps everything it had.
        assert "notice" not in registry.widget_types
        assert converted(notice(), registry) == notice()["widget"]

    def test_the_problem_report_names_the_role_and_the_line(
        self, tmp_path: Path
    ) -> None:
        code = '\n\nraise ValueError("private")\n'

        [error] = registry_with(tmp_path, "2.0.0", code).errors

        assert error.reason is not None
        reason = error.reason.as_dict()
        assert reason["kind"] == "ValueError"
        assert reason["inInklet"] == {"file": "migrations", "line": 3}
        assert "private" not in json.dumps(reason)


class TestStorage:
    @pytest.mark.parametrize("version", ["2.0.0", "3.0.0"])
    async def test_nothing_but_a_save_changes_the_stored_bytes(
        self, hass: HomeAssistant, call: Call, storage: dict[str, Any], version: str
    ) -> None:
        original = hall()
        before = json.dumps(original)
        store_records(storage, original, stored("kitchen", [text()]))
        await install(hass, "1.0.0")
        await restart(hass)
        data = hass.data[DOMAIN]

        await install(hass, version)
        await async_reload_widgets(hass)
        assert bytes_of(storage) == before
        await restart(hass)
        dashboard = data.dashboards.get("hall")
        assert widget_of(dashboard)["version"] == version
        for for_device in (False, True):
            await async_render_dashboard(hass, dashboard, for_device=for_device)
        assert (await call("compose_preview", dashboard=original))["success"]
        assert bytes_of(storage) == before

        # These write the whole file again, with the record as the store keeps it.
        kitchen = stored("kitchen", [text(value="Changed")])
        saved = await call(
            "update_dashboard", dashboard_id="kitchen", dashboard=kitchen
        )
        assert saved["success"]
        assert (await call("create_dashboard", dashboard=dashboard_with([])))["success"]
        assert (await call("delete_dashboard", dashboard_id="kitchen"))["success"]
        assert len(stored_records(storage)) == 2
        assert bytes_of(storage) == before
        assert json.dumps(original) == before

    async def test_a_save_stores_the_new_form_and_keeps_the_original_once(
        self, hass: HomeAssistant, call: Call, storage: dict[str, Any]
    ) -> None:
        original = hall()
        store_records(storage, deepcopy(original))
        await install(hass, "2.0.0")
        await restart(hass)
        [opened] = (await call("bootstrap"))["result"]["dashboards"]

        saved = await save(call, opened)

        assert widget_of(stored_records(storage)[0]) == {
            "type": "notice",
            "version": "2.0.0",
            "sources": {"subject": [{"id": "sensor.door"}]},
            "options": {"headline": "Door open"},
        }
        [version] = storage["opendisplay_studio.versions.hall"]["data"]["versions"]
        assert version == original
        again = await save(call, saved)
        assert len(await listed(call, "hall")) == 1

        restored = await go_back(call, again, original["updatedAt"])
        assert widget_of(restored["result"]["dashboard"])["version"] == "2.0.0"
        kept = storage["opendisplay_studio.versions.hall"]["data"]["versions"]
        assert kept[-1] == original

    async def test_a_form_that_is_too_new_survives_a_save_as_an_earlier_version(
        self, hass: HomeAssistant, call: Call, storage: dict[str, Any]
    ) -> None:
        item = notice("2.0.0")
        item["widget"]["version"] = "2.5.0"
        store_records(storage, hall(item))
        await install(hass, "2.0.0")
        await restart(hass)
        [opened] = (await call("bootstrap"))["result"]["dashboards"]
        assert widget_of(stored_records(storage)[0])["version"] == "2.5.0"

        await save(call, opened)

        assert widget_of(stored_records(storage)[0])["version"] == "2.0.0"
        [version] = storage["opendisplay_studio.versions.hall"]["data"]["versions"]
        assert widget_of(version)["version"] == "2.5.0"

    async def test_a_missing_package_converts_when_it_returns(
        self, hass: HomeAssistant, call: Call, storage: dict[str, Any]
    ) -> None:
        store_records(storage, hall())
        await restart(hass)
        [opened] = (await call("bootstrap"))["result"]["dashboards"]
        await save(call, opened, name="Saved without it")
        assert widget_of(stored_records(storage)[0]) == notice()["widget"]

        await install(hass, "2.0.0")
        await async_reload_widgets(hass)

        dashboard = hass.data[DOMAIN].dashboards.get("hall")
        assert dashboard["name"] == "Saved without it"
        assert widget_of(dashboard)["options"] == {"headline": "Door open"}


async def test_preview_media_source_and_sending_draw_the_old_value(
    hass: HomeAssistant, call: Call, storage: dict[str, Any]
) -> None:
    value = hall()
    value["display"]["deviceId"] = "device-1"
    store_records(storage, value)
    await install(hass, "2.0.0")
    await restart(hass)
    studio: OpenDisplayStudioData = hass.data[DOMAIN]
    dashboard = studio.dashboards.get("hall")
    assert dashboard is not None
    sent: list[bytes | None] = []

    async def upload(service_call: ServiceCall) -> None:
        identifier = service_call.data["image"]["media_content_id"]
        sent.append(studio.cache.get(identifier.rsplit("sent-", 1)[-1]))

    hass.services.async_register("opendisplay", "upload_image", upload)

    preview = await call("compose_preview", dashboard=value)
    delivered = await call("send_to_device", dashboard=value)
    drawn = await async_render_dashboard(hass, dashboard, for_device=True)
    [element] = drawn.compiled.elements

    assert element["value"] == "Door open sensor.door"
    assert "Door open sensor.door" in preview["result"]["yaml"]
    assert delivered["success"]
    assert sent == [drawn.picture.png]

    # A dashboard that was made with the new version gives the same picture.
    made_new = hall(container("box", [notice("2.0.0")]))
    widget_of(made_new)["sources"]["subject"][0]["id"] = "sensor.door"
    fresh = validate_dashboard(made_new, studio.widgets)
    expected = await async_render_dashboard(hass, fresh, for_device=True)
    assert drawn.picture.png == expected.picture.png

    media = await OpenDisplayStudioMediaSource(hass).async_resolve_media(
        MediaSourceItem(hass, DOMAIN, "hall", None)
    )
    token = media.url.rsplit("/", 1)[-1].removesuffix(".png")
    assert studio.cache.get(token) == expected.picture.png


class TestFiles:
    """A file made with an older version of the widget."""

    def file(self, **options: Any) -> dict[str, Any]:
        return with_items("version-2-advanced", [notice(**options)])

    @pytest.mark.usefixtures("storage")
    async def test_a_new_dashboard_gets_the_new_form(
        self, hass: HomeAssistant, call: Call
    ) -> None:
        await install(hass, "2.0.0")
        await restart(hass)

        response = await call("read_dashboard_file", file=self.file())

        widget = widget_of(response["result"]["design"])
        assert widget["version"] == "2.0.0"
        assert widget["options"] == {"headline": "Door open"}

    @pytest.mark.usefixtures("storage")
    async def test_the_open_dashboard_gets_the_new_form(
        self, hass: HomeAssistant, call: Call
    ) -> None:
        await install(hass, "2.0.0")
        await restart(hass)

        response = await call(
            "prepare_import",
            file=self.file(),
            mode="advanced",
            display={"width": 800, "height": 480, "palette": "bw"},
        )

        widget = widget_of(response["result"]["content"])
        assert widget["version"] == "2.0.0"
        assert widget["sources"] == {"subject": [{"id": "sensor.door"}]}

    @pytest.mark.usefixtures("storage")
    async def test_the_edited_yaml_of_the_open_dashboard_gets_the_new_form(
        self, hass: HomeAssistant, call: Call
    ) -> None:
        await install(hass, "2.0.0")
        await restart(hass)

        applied = await call("read_dashboard_file", file=self.file(), mode="advanced")
        imported = await call("read_dashboard_file", file=self.file())

        assert applied["success"], applied
        assert applied["result"] == imported["result"]
        widget = widget_of(applied["result"]["design"])
        assert widget["version"] == "2.0.0"
        assert widget["options"] == {"headline": "Door open"}

    @pytest.mark.usefixtures("storage")
    @pytest.mark.parametrize(
        ("version", "options", "reason"),
        [
            (
                "1.0.0",
                {"message": "Hi", "sizee": 1},
                (
                    "notice was not converted from 1.0.0 to 2.0.0: "
                    "widget.options.sizee is not an option of notice"
                ),
            ),
            (
                "3.0.0",
                {"title": "Hi"},
                (
                    "made with notice 3.0.0, which is newer than the installed 2.0.0: "
                    "widget.options.title is not an option of notice"
                ),
            ),
        ],
        ids=["a wrong option beside old ones", "too new"],
    )
    async def test_edited_yaml_is_refused_like_an_import(
        self,
        hass: HomeAssistant,
        call: Call,
        version: str,
        options: dict[str, Any],
        reason: str,
    ) -> None:
        await install(hass, "2.0.0")
        await restart(hass)
        item = {**notice(version, **options), "name": "Door"}
        file = with_items("version-2-advanced", [item])

        applied = await call("read_dashboard_file", file=file, mode="advanced")
        imported = await call("read_dashboard_file", file=file)

        assert applied["error"] == imported["error"]
        assert applied["error"]["message"] == f"Door.widget: {reason}"

    @pytest.mark.usefixtures("storage")
    async def test_an_unknown_setting_beside_old_options_is_still_refused(
        self, hass: HomeAssistant, call: Call
    ) -> None:
        await install(hass, "2.0.0")
        await restart(hass)
        file = self.file()
        file["dashboard"]["items"][0]["widget"]["option"] = {}

        response = await call("read_dashboard_file", file=file, mode="advanced")

        assert response["error"]["message"].startswith("w.widget.option is not a")

    def test_an_address_that_a_migration_moves_is_still_asked_about(
        self, tmp_path: Path
    ) -> None:
        registry = registry_with(tmp_path, "2.0.0")
        here = Installation(registry, DEFAULT_PRIMITIVES, BUNDLED_FONTS)
        address = "https://photos.example/garden.png"
        file = self.file(message=address)

        [found] = addresses(file, here)
        assert found["address"] == address
        left = new(file, address, installation=here)["design"]
        assert widget_of(left)["options"] == {"headline": "Nothing new"}

    async def test_an_export_has_the_installed_version(
        self, hass: HomeAssistant, call: Call, storage: dict[str, Any]
    ) -> None:
        store_records(storage, hall())
        await install(hass, "2.0.0")
        await restart(hass)

        response = await call("export_dashboard", dashboard=hall())

        widget = widget_of(response["result"]["file"]["dashboard"])
        assert widget["version"] == "2.0.0"
        assert widget["options"] == {"headline": "Door open"}

"""
Read the file of a dashboard or a group.

A dashboard replaces what is in the open one or becomes a new one. A group is added to
the open one. Everything the user is asked and told about them is the same.
"""

from __future__ import annotations

from dataclasses import dataclass, field, replace
from typing import Any, Final

from custom_components.opendisplay_studio.basic_layout import without_region
from custom_components.opendisplay_studio.dashboard_files import (
    DashboardFile,
    DashboardFileError,
    export_group_file,
    read_file,
    read_group_file,
)
from custom_components.opendisplay_studio.dashboards import MODES, checked_area
from custom_components.opendisplay_studio.display_change import (
    Installation,
    fitted_design,
    validated_design,
    with_mapped_colors,
)
from custom_components.opendisplay_studio.entity_choices import EntityQuestions
from custom_components.opendisplay_studio.entity_places import EntityPlaces
from custom_components.opendisplay_studio.group_scale import group_on_display
from custom_components.opendisplay_studio.import_report import import_report
from custom_components.opendisplay_studio.items import element_label
from custom_components.opendisplay_studio.source_slots import read_slots
from custom_components.opendisplay_studio.unknown_settings import (
    refuse_unknown_settings,
)
from custom_components.opendisplay_studio.validation import (
    DashboardValidationError,
    fail,
    string,
)
from custom_components.opendisplay_studio.web_addresses import (
    address_uses,
    addresses_by_id,
    without_web_addresses,
)

# What an import into the open dashboard replaces, as far as the file has it.
REPLACED_KEYS: Final = ("language", "timeFormat", "layout", "items")
# Validation needs a name, and the panel does not send that of the open dashboard.
ANY_NAME: Final = "Import"


@dataclass(frozen=True, slots=True)
class Choices:
    """What the user answered to the report of a file; nothing, before it was shown."""

    # Which color of the dashboard's palette each color of the file becomes.
    color_map: dict[str, str] = field(default_factory=dict)
    # The ids of the web addresses the dashboard must not load.
    leave_out: frozenset[str] = frozenset()
    # The entity here for each entity of the file that is replaced.
    entities: dict[str, str] = field(default_factory=dict)
    # The entities for each named slot of the file that is not skipped.
    slots: dict[str, list[str]] = field(default_factory=dict)


NO_CHOICES: Final = Choices()


def _in_region(items: object, place: str = "items") -> str | None:
    """Return what to call the first element, at any depth, that is in a region."""
    if not isinstance(items, list):
        return None
    for index, item in enumerate(items):
        if not isinstance(item, dict):
            continue
        label = element_label(item, f"{place}[{index}]")
        if "region" in item:
            return label
        found = _in_region(item.get("children"), f"{label}.children")
        if found is not None:
            return found
    return None


def _without_regions(items: list[Any]) -> list[dict[str, Any]]:
    """
    Take the widgets of a basic dashboard out of a grid the file does not have.

    A basic dashboard holds only widgets, each in a region, so anything else in the file
    means that it was not made by Studio.
    """
    freed = []
    for item in items:
        if (
            not isinstance(item, dict)
            or item.get("kind") != "widget"
            or "region" not in item
        ):
            fail("a file with regions may hold only widgets, each in a region")
        string(item["region"], "item.region", 64)
        freed.append(without_region(item))
    return freed


def _read(raw_file: object) -> tuple[DashboardFile, bool]:
    """Return what a file holds, and whether it lost the grid its widgets were in."""
    file = read_file(raw_file)
    design = file.design
    in_region = _in_region(design["items"]) if design["mode"] == "advanced" else None
    if in_region is None:
        return file, False
    if file.version > 1:
        fail(f"{in_region}.region belongs to a basic dashboard")
    return file, True


def _questions(
    file: DashboardFile, items: list[dict[str, Any]], installation: Installation
) -> EntityQuestions:
    """Return what to ask about the entities of a file and its validated elements."""
    return EntityQuestions(
        items,
        read_slots(file.slots, items, installation.widgets),
        EntityPlaces(installation.widgets, installation.primitives),
        installation.entities,
    )


def _with_choices(
    design: dict[str, Any],
    questions: EntityQuestions,
    choices: Choices,
    installation: Installation,
) -> dict[str, Any]:
    """
    Apply what the user chose to a validated design, but for the colors.

    The entities were asked before anything was left out, so a choice may be about one
    that only an Image that is gone has used.
    """
    design = _without_left_out(design, choices.leave_out, installation)
    if not choices.entities and not choices.slots:
        return design
    items = questions.applied(design["items"], choices.entities, choices.slots)
    return validated_design({**design, "items": items}, installation)


def _report(
    items: list[dict[str, Any]], installation: Installation, *, grid_lost: bool
) -> dict[str, Any]:
    return import_report(
        items, installation.widgets, installation.fonts, grid_lost=grid_lost
    )


def _without_left_out(
    design: dict[str, Any], leave_out: frozenset[str], installation: Installation
) -> dict[str, Any]:
    """Take the addresses the user does not want out of a validated design."""
    if not leave_out:
        return design
    found = addresses_by_id(design["items"])
    if not leave_out <= found.keys():
        raise DashboardFileError(
            "choice_not_in_file",
            "The file does not have a web address that was left out; import it again",
        )
    left_out = {found[choice] for choice in leave_out}
    reviewed = {use for use in address_uses(design["items"]) if use[0] not in left_out}
    items = without_web_addresses(design["items"], left_out)
    design = validated_design({**design, "items": items}, installation)
    # An option that is left out takes its default. That can be an address too: the same
    # one, or one the user was not asked about, at least not for this use.
    if not address_uses(design["items"]) <= reviewed:
        raise DashboardFileError(
            "address_stays",
            "A widget uses a web address by default, so it cannot be left out",
        )
    return design


def prepare_new(
    raw_file: object,
    installation: Installation,
    choices: Choices = NO_CHOICES,
    *,
    open_mode: str | None = None,
) -> dict[str, Any]:
    """
    Check a file for a new dashboard, or the edited YAML of one open in `open_mode`.

    Returns its design, what the user has to know first and the entities to ask for. The
    elements stay on the display they were made for, so nothing is fitted or recolored.
    The widgets of a grid that is lost keep the frames they were saved with. A setting
    that Studio does not know is refused in the edited YAML and ignored in a file.
    """
    if open_mode is None:
        file, grid_lost = _read(raw_file)
    else:
        file, grid_lost = _read_for_open(raw_file, open_mode), False
    design = file.design
    if grid_lost:
        design["items"] = _without_regions(design["items"])
    design = validated_design(design, installation)
    if open_mode is not None:
        refuse_unknown_settings(raw_file, design)
    questions = _questions(file, design["items"], installation)
    design = _with_choices(design, questions, choices, installation)
    return {
        "design": design,
        "report": _report(design["items"], installation, grid_lost=grid_lost),
        "entities": questions.report(),
    }


def _check_mode(file: DashboardFile, open_mode: str) -> None:
    """Refuse a file made in the other editor; there is no way from one to the other."""
    file_mode = file.design["mode"]
    if file_mode == open_mode or file_mode not in tuple(MODES):
        return  # validation refuses a mode that does not exist
    if file.version == 1:
        raise DashboardFileError(
            "mode_unknown",
            "The file is from an older version and does not say which editor it is for",
        )
    message = f"The file is a {file_mode} dashboard, and the open one is {open_mode}"
    code = f"file_is_{file_mode}"
    raise DashboardFileError(code, message)


def _read_for_open(raw_file: object, open_mode: str) -> DashboardFile:
    """Return what a file holds when it can take the place of the open dashboard's."""
    file, grid_lost = _read(raw_file)
    if grid_lost:
        raise DashboardFileError(
            "grid_lost",
            "The file does not have the grid its widgets were in; import it in the "
            "list of dashboards",
        )
    _check_mode(file, open_mode)
    return file


def prepare_import(
    raw_file: object,
    mode: str,
    display: dict[str, Any],
    choices: Choices,
    installation: Installation,
) -> dict[str, Any]:
    """
    Validate a file against the open dashboard's display and bring its colors over.

    Returns the `content` ready to replace that of the dashboard, the colors the palette
    lacks that the user still has to map (those not yet in `choices`), what the user has
    to know first and the entities to ask for. In a basic dashboard the layout comes
    with the widgets, and the display of the open dashboard decides their frames.
    """
    file = _read_for_open(raw_file, mode)
    named = replace(file, design={**file.design, "name": ANY_NAME})
    design, review = _for_open(named, display, choices, installation)
    # The frames of a basic dashboard always follow from its layout.
    adjusted = mode == "advanced" and review["adjusted"]
    content = {key: design[key] for key in REPLACED_KEYS if key in design}
    return {"content": content, **review, "adjusted": adjusted}


def _for_open(
    file: DashboardFile,
    display: dict[str, Any],
    choices: Choices,
    installation: Installation,
) -> tuple[dict[str, Any], dict[str, Any]]:
    """
    Bring the design of a file onto the display of the open dashboard.

    Also returns what the user has to know and to choose. `adjusted` says that elements
    had to be made smaller or moved nearer to fit.
    """
    source_palette = file.design["display"].get("palette")
    design, filled, fitted = fitted_design(file.design, display, installation)
    questions = _questions(file, design["items"], installation)
    design = _with_choices(design, questions, choices, installation)
    design, to_map = with_mapped_colors(design, choices.color_map, installation)
    return design, {
        "colorsToMap": to_map,
        "sourcePalette": source_palette,
        "adjusted": fitted != filled,
        "report": _report(design["items"], installation, grid_lost=False),
        "entities": questions.report(),
    }


def read_group(
    raw_file: object, installation: Installation
) -> tuple[DashboardFile, dict[str, Any]]:
    """
    Return the file of a group, and its design validated on the display it is made for.

    That display says which values the group may have. The group is the only element.
    """
    try:
        file = read_group_file(raw_file)
        in_region = _in_region(file.design["items"])
        if in_region is not None:
            fail(f"{in_region}.region belongs to a basic dashboard")
        return file, validated_design(file.design, installation)
    except DashboardValidationError as err:
        raise _invalid_group(err) from err


def _invalid_group(err: DashboardValidationError) -> DashboardFileError:
    return DashboardFileError("invalid_group", str(err))


def reviewed_group_file(
    raw_file: object, choices: Choices, installation: Installation
) -> dict[str, Any]:
    """
    Return the file of a group with what the user chose in its review.

    The group stays on the display it was made for, so it keeps its size and its colors.
    """
    file, design = read_group(raw_file, installation)
    questions = _questions(file, design["items"], installation)
    try:
        return export_group_file(
            _with_choices(design, questions, choices, installation)
        )
    except DashboardValidationError as err:
        raise _invalid_group(err) from err


def prepare_group(
    raw_file: object,
    display: dict[str, Any],
    choices: Choices,
    installation: Installation,
) -> dict[str, Any]:
    """
    Validate the file of a group and bring it onto the display of the open dashboard.

    Returns the `group` with the review of `prepare_import`. One that is too large for
    the display is scaled down as a whole. `templated` and `minimum` name the elements
    that did not get smaller with it, or not as much.
    """
    file, made = read_group(raw_file, installation)
    [group] = made["items"]
    try:
        area = checked_area(display)
        placed = group_on_display(group, made["display"], area, installation.primitives)
        on_display = replace(file, design={**made, "items": [placed.group]})
        design, review = _for_open(on_display, display, choices, installation)
    except DashboardValidationError as err:
        raise _invalid_group(err) from err
    [group_here] = design["items"]
    return {
        "group": group_here,
        **review,
        "adjusted": placed.group != group or review["adjusted"],
        "templated": placed.templated,
        "minimum": placed.minimum,
    }

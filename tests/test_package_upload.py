"""An uploaded package is read as data: every limit, every refusal and no code."""

from __future__ import annotations

import random
import stat
import sys
import tracemalloc
import warnings
from hashlib import sha256
from io import BytesIO
from typing import TYPE_CHECKING
from zipfile import ZIP_BZIP2, ZIP_LZMA, ZIP_STORED, ZIP_ZSTANDARD, ZipFile, ZipInfo

import pytest

from custom_components.opendisplay_studio.package_upload import (
    MAX_ENTRIES,
    MAX_FILES,
    MAX_MANIFEST_BYTES,
    MAX_PATH_LENGTH,
    MAX_UNPACKED_BYTES,
    MAX_ZIP_BYTES,
    PackageError,
    read_upload,
)
from custom_components.opendisplay_studio.strangers_text import shown_text

from .uploaded_packages import (
    FOLDER,
    MANIFEST,
    code_that_leaves,
    package_files,
    picture,
    zipped,
    zipped_entries,
)

if TYPE_CHECKING:
    from pathlib import Path

TOO_LARGE = "package_too_large"
INVALID = "invalid_package"


def refusal(data: bytes) -> PackageError:
    with pytest.raises(PackageError) as refused:
        read_upload(data)
    return refused.value


def with_manifest(manifest: str | bytes) -> bytes:
    return zipped({**package_files(), "widget.yml": manifest})


def with_file(name: str, content: str | bytes = "") -> bytes:
    return zipped({**package_files(), name: content})


def test_a_package_is_read_with_all_its_files() -> None:
    data = zipped({**package_files(), "notes/unknown.xyz": "kept"})

    upload = read_upload(data)

    assert upload.digest == sha256(data).hexdigest()
    assert upload.folder == "washing_machine"
    assert upload.manifest["name"] == "Washing machine"
    assert upload.files["notes/unknown.xyz"] == b"kept"
    assert set(upload.files) == {*package_files(), "notes/unknown.xyz"}
    assert (upload.preview or "").startswith("data:image/png;base64,")


@pytest.mark.parametrize(
    "folder", ["", "hello-main/", "repo-main/widgets/other_name/", "./washing_machine/"]
)
def test_the_package_is_found_at_any_depth_and_named_by_its_id(folder: str) -> None:
    upload = read_upload(zipped(package_files(), folder))

    assert upload.folder == "washing_machine"
    assert set(upload.files) == set(package_files())


def test_what_is_beside_the_package_and_what_a_computer_added_is_left_out() -> None:
    left_out = [
        ("README.md", "beside it"),
        ("washing_machine_old/renderer.py", "beside it"),
        ("__MACOSX/washing_machine/widget.yml", "a Mac"),
        (".git/widget.yml", "git"),
        (f"{FOLDER}__pycache__/renderer.cpython-314.pyc", "Python"),
        (f"{FOLDER}old.pyc", "Python"),
        (f"{FOLDER}.DS_Store", "a Mac"),
        (f"{FOLDER}.idea/workspace.xml", "an editor"),
    ]

    upload = read_upload(zipped_entries([*left_out]))

    assert set(upload.files) == set(package_files())


def test_nothing_of_a_package_runs_or_is_imported(tmp_path: Path) -> None:
    trace = tmp_path / "trace"
    before = set(sys.modules)

    read_upload(zipped(package_files(trace)))

    assert not trace.exists()
    assert not {name for name in set(sys.modules) - before if "washing" in name}


def test_code_with_a_mistake_is_not_compiled() -> None:
    code = "this is no Python ("
    files = {"renderer.py": code, "provider.py": code, "migrations.py": code}

    assert read_upload(zipped({**package_files(), **files})).files["renderer.py"]


# How much there may be, tested at each limit and one above it.


def padded_zip(size: int) -> bytes:
    empty = len(zipped({**package_files(), "pad": b""}, method=ZIP_STORED))
    padding = {"pad": bytes(size - empty)}
    return zipped({**package_files(), **padding}, method=ZIP_STORED)


def test_a_zip_file_may_have_two_megabytes() -> None:
    data = padded_zip(MAX_ZIP_BYTES)
    assert len(data) == 2 * 1024 * 1024

    assert read_upload(data)
    assert refusal(padded_zip(MAX_ZIP_BYTES + 1)).code == TOO_LARGE


def test_a_package_may_unpack_to_eight_megabytes() -> None:
    files = {
        name: content.encode() if isinstance(content, str) else content
        for name, content in package_files().items()
    }
    room = 8 * 1024 * 1024 - sum(map(len, files.values()))
    assert MAX_UNPACKED_BYTES == 8 * 1024 * 1024

    assert read_upload(zipped({**files, "zeros": bytes(room)}))
    assert refusal(zipped({**files, "zeros": bytes(room + 1)})).code == TOO_LARGE


def test_a_huge_file_is_given_up_early() -> None:
    data = with_file("zeros", bytes(100 * 1024 * 1024))
    tracemalloc.start()
    try:
        assert refusal(data).code == TOO_LARGE
        peak = tracemalloc.get_traced_memory()[1]
    finally:
        tracemalloc.stop()

    assert peak < 4 * MAX_UNPACKED_BYTES


def test_a_package_may_have_two_hundred_files() -> None:
    more = {f"{number}.txt": "" for number in range(200 - len(package_files()))}
    assert MAX_FILES == 200

    assert len(read_upload(zipped({**package_files(), **more})).files) == 200
    assert refusal(zipped({**package_files(), **more, "one.txt": ""})).code == TOO_LARGE


def test_a_zip_file_may_have_a_thousand_entries() -> None:
    more = [(f"beside/{number}", "") for number in range(1000 - len(package_files()))]
    assert MAX_ENTRIES == 1000

    assert read_upload(zipped_entries([*more]))
    # Nothing looks at the names, so not at this one either.
    assert refusal(zipped_entries([*more, ("../x", "")])).code == TOO_LARGE


def test_a_path_may_have_two_hundred_characters() -> None:
    longest = "a" * (200 - len(FOLDER))
    assert MAX_PATH_LENGTH == 200

    assert longest in read_upload(with_file(longest)).files
    assert refusal(with_file(longest + "a")).code == INVALID


def test_a_manifest_may_have_64_kilobytes() -> None:
    comment = "#" * (64 * 1024 - len(MANIFEST))
    assert MAX_MANIFEST_BYTES == 64 * 1024

    assert read_upload(with_manifest(MANIFEST + comment))
    assert refusal(with_manifest(MANIFEST + comment + "#")).code == INVALID


def test_an_id_may_have_64_characters() -> None:
    def named(length: int) -> bytes:
        return with_manifest(
            MANIFEST.replace("id: washing-machine", "id: " + "a" * length)
        )

    assert read_upload(named(64)).folder == "a" * 64
    assert refusal(named(65)).code == INVALID


# Files that are no ZIP file, or a damaged one.


@pytest.mark.parametrize("data", [b"", b"PK", b"this is no ZIP file", bytes(1000)])
def test_what_is_no_zip_file_cannot_be_read(data: bytes) -> None:
    assert refusal(data).code == INVALID


@pytest.mark.parametrize("method", [ZIP_BZIP2, ZIP_LZMA, ZIP_ZSTANDARD])
def test_only_the_usual_ways_to_pack_are_read(method: int) -> None:
    assert refusal(zipped(package_files(), method=method)).code == INVALID


def with_password(data: bytes) -> bytes:
    """Mark the last entry in the list at the end as encrypted."""
    marked = bytearray(data)
    marked[data.rindex(b"PK\x01\x02") + 8] |= 1
    return bytes(marked)


def test_a_zip_file_with_a_password_is_refused() -> None:
    refused = refusal(with_password(zipped(package_files())))

    assert refused.code == INVALID
    assert "password" in str(refused)


def test_a_file_that_lies_about_its_size_is_refused() -> None:
    data = bytearray(with_file("a.txt", "x" * 1000))
    position = data.rindex(b"PK\x01\x02") + 24
    assert data[position : position + 4] == (1000).to_bytes(4, "little")
    data[position : position + 4] = (10).to_bytes(4, "little")

    assert refusal(bytes(data)).code == INVALID


def test_a_damaged_zip_file_always_has_a_code() -> None:
    """Whatever `zipfile`, zlib, YAML or the picture raise ends in a `PackageError`."""
    whole = zipped(package_files())
    stored = zipped(package_files(), method=ZIP_STORED)
    chance = random.Random(20)  # noqa: S311
    refused = 0
    for number in range(3000):
        data = bytearray(whole if number % 2 else stored)
        for _ in range(chance.randint(1, 4)):
            data[chance.randrange(len(data))] = chance.randrange(256)
        if number % 5 == 0:
            del data[chance.randrange(len(data)) :]
        try:
            read_upload(bytes(data))
        except PackageError:
            refused += 1

    assert refused > 1000


# Names that could leave the folder, and entries that are no files.


@pytest.mark.parametrize(
    "name",
    [
        "/etc/passwd",
        "../renderer.py",
        "washing_machine/../../x.py",
        "washing_machine\\x.py",
        "C:/x.py",
        "washing_machine/a:b",
        "washing_machine/a\nb",
        "washing_machine/a\x7fb",
        "washing_machine/a\x85b",
        "washing_machine/widget.yml",
        "Washing_Machine/Renderer.PY",
        "washing_machine/./renderer.py",
        # A file cannot also be a folder.
        "washing_machine/renderer.py/x.py",
        "washing_machine",
        "beside/..",
        ".",
    ],
)
def test_a_name_that_is_not_safe_is_refused(name: str) -> None:
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", UserWarning)
        data = zipped_entries([(name, "x")])

    assert refusal(data).code == INVALID


def test_a_name_that_zipfile_would_cut_is_refused() -> None:
    data = with_file("noQtes.txt").replace(b"noQtes", b"no\0tes")
    with ZipFile(BytesIO(data)) as archive:
        assert "washing_machine/no" in archive.namelist()

    assert refusal(data).code == INVALID


def test_two_spellings_of_the_same_letter_are_the_same_name() -> None:
    data = zipped({**package_files(), "\u00e4.txt": "", "a\u0308.TXT": ""})

    assert refusal(data).code == INVALID


def entry_of_kind(name: str, kind: int) -> ZipInfo:
    entry = ZipInfo(name)
    entry.create_system = 3
    entry.external_attr = (kind | 0o777) << 16
    return entry


@pytest.mark.parametrize(
    "kind", [stat.S_IFLNK, stat.S_IFIFO, stat.S_IFCHR, stat.S_IFBLK, stat.S_IFSOCK]
)
def test_a_link_or_a_device_is_refused(kind: int) -> None:
    entry = entry_of_kind("washing_machine/other.py", kind)

    assert refusal(zipped_entries([(entry, "/etc/passwd")])).code == INVALID


def test_a_link_or_unusual_packing_beside_the_package_does_no_harm() -> None:
    """A download from GitHub has everything of its repository."""
    unusual = ZipInfo("beside/packed.txt")
    unusual.compress_type = ZIP_BZIP2
    entries: list[tuple[ZipInfo | str, str | bytes]] = [
        (entry_of_kind("beside/link", stat.S_IFLNK), "/etc/passwd"),
        (entry_of_kind(f"{FOLDER}.venv/python", stat.S_IFLNK), "/usr/bin/python"),
        (unusual, "x"),
        ("beside/secret.txt", "x"),
    ]

    upload = read_upload(with_password(zipped_entries(entries)))

    assert set(upload.files) == set(package_files())


@pytest.mark.parametrize("name", ["beside/a:b", "../beside", "beside/../x"])
def test_an_unsafe_name_beside_the_package_is_refused(name: str) -> None:
    assert refusal(zipped_entries([(name, "")])).code == INVALID


def test_a_name_must_fit_on_a_disk() -> None:
    """A disk allows 255 bytes for each part, and one letter can have four."""
    longest = "\U0001f600" * 63 + "abc"
    assert len(longest.encode()) == 255

    assert longest in read_upload(with_file(longest)).files
    assert refusal(with_file(longest + "d")).code == INVALID


def test_files_and_folders_of_unix_are_read() -> None:
    folder = ZipInfo("washing_machine/assets/")
    folder.external_attr = (stat.S_IFDIR | 0o755) << 16
    file = ZipInfo("washing_machine/assets/a.txt")
    file.external_attr = (stat.S_IFREG | 0o644) << 16

    upload = read_upload(zipped_entries([(folder, ""), (file, "a")]))

    assert upload.files["assets/a.txt"] == b"a"
    assert "assets" not in upload.files


# Which package it is.


def test_a_zip_file_without_a_manifest_is_no_package() -> None:
    refused = refusal(zipped({"renderer.py": ""}))

    assert refused.code == INVALID
    assert "widget.yml" in str(refused)


def test_only_one_package_can_be_uploaded_at_a_time() -> None:
    refused = refusal(zipped_entries([("second/widget.yml", MANIFEST)]))

    assert refused.code == "several_packages"
    assert "washing_machine" in str(refused)
    assert "second" in str(refused)


# What `widget.yml` says.


def test_a_manifest_may_begin_with_a_byte_order_mark() -> None:
    assert read_upload(with_manifest(MANIFEST.encode("utf-8-sig")))


@pytest.mark.parametrize(
    "manifest",
    [
        "",
        "- a list",
        "a: [",
        "a: 1\n---\nb: 2",
        MANIFEST.encode("utf-16"),
        b"name: \xff",
        "[" * 2000,
        "[" * MAX_MANIFEST_BYTES,
        "- " * (MAX_MANIFEST_BYTES // 2),
        "{a: " * (MAX_MANIFEST_BYTES // 4),
        "!!python/object/apply:os.system [ls]",
        "api: 2099-99-99",
        "api: " + "9" * 5000,
        "api: 0x" + "f" * 5000,
        "? [a, b]\n: c",
        MANIFEST + "unknown: 1\n",
        MANIFEST + "options: [{section: A, fields: [{key: a, label: A, "
        "selector: {select: {options: 5}}, showWhen: {b: 1}}, {key: b, label: B, "
        "selector: {select: {options: 5}}}]}]\n",
        MANIFEST.replace("id: washing-machine", "id: ../x"),
    ],
)
def test_a_manifest_that_is_wrong_is_refused(manifest: str | bytes) -> None:
    assert refusal(with_manifest(manifest)).code == INVALID


def test_a_manifest_that_grows_through_aliases_is_refused() -> None:
    levels = ["description: &a0 [x, x, x, x, x, x, x, x, x]"]
    levels += [
        f"k{level}: &a{level} [{', '.join([f'*a{level - 1}'] * 9)}]"
        for level in range(1, 10)
    ]

    refused = refusal(with_manifest("\n".join(levels)))

    assert refused.code == INVALID
    assert "alias" in str(refused)


def test_a_package_for_a_newer_studio_says_so_before_anything_else() -> None:
    manifest = "minStudioVersion: 99.0.0\nsomethingNew: true\n"

    refused = refusal(with_manifest(manifest))

    assert refused.code == "needs_newer_studio"
    assert "99.0.0" in str(refused)


@pytest.mark.parametrize(
    "missing", ["renderer.py", "provider.py", "translations/en.json"]
)
def test_a_file_that_the_loader_needs_must_be_there(missing: str) -> None:
    files = package_files()
    del files[missing]

    refused = refusal(zipped(files))

    assert refused.code == INVALID
    assert missing in str(refused)


@pytest.mark.parametrize("role", ["renderer", "provider"])
@pytest.mark.parametrize(
    "path",
    ["../x.py", "../washing_machine/renderer.py", "/x.py", "a\\\\x.py", "C:/x.py", ""],
)
def test_code_outside_the_package_is_refused(role: str, path: str) -> None:
    manifest = MANIFEST.replace("provider: provider.py\n", "")

    refused = refusal(with_manifest(f'{manifest}{role}: "{path}"\n'))

    assert refused.code == INVALID
    assert role in str(refused)


@pytest.mark.parametrize("path", ["code/draw.py", "./code/draw.py"])
def test_code_may_be_in_a_folder_of_the_package(path: str) -> None:
    files = {
        **package_files(manifest=f"{MANIFEST}renderer: {path}\n"),
        "code/draw.py": "",
    }

    assert read_upload(zipped(files)).manifest["renderer"] == path


# What a list shows of it.


@pytest.mark.parametrize(
    "preview", [b"no picture", picture((401, 10)), picture(picture_format="JPEG")]
)
def test_a_package_with_an_unusable_picture_has_none(preview: bytes) -> None:
    assert read_upload(with_file("preview.png", preview)).preview is None


def test_a_package_without_a_picture_has_none() -> None:
    files = package_files()
    del files["preview.png"]

    assert read_upload(zipped(files)).preview is None


def test_text_of_a_stranger_loses_what_could_mislead() -> None:
    assert shown_text("Clock\u202egnp.exe\u2066\u200f", 100) == "Clockgnp.exe"
    assert shown_text(" two\n\tlines\x00\x1b[1m ", 100) == "two lines[1m"
    assert shown_text("half \ud83d pair", 100) == "half pair"
    # The joiner in the picture of a mechanic, which is one character for the eye.
    assert shown_text("\U0001f469\u200d\U0001f527", 100) == "\U0001f469\u200d\U0001f527"


@pytest.mark.parametrize(
    "text", ["\u3164", "\u2800", "\u034f", "\u200d\u200c", "\u115f \u1160\uffa0\ufe0f"]
)
def test_text_that_shows_nothing_is_empty(text: str) -> None:
    assert shown_text(text, 100) == ""


def test_marks_are_not_stacked_over_other_lines() -> None:
    assert shown_text("a" + "\u0301" * 50 + "b", 100) == "a" + "\u0301" * 4 + "b"
    # Vietnamese has two on one letter.
    assert shown_text("e\u0302\u0301", 100) == "e\u0302\u0301"


def test_text_of_a_stranger_is_cut() -> None:
    assert shown_text("a" * 100, 100) == "a" * 100
    assert shown_text("a" * 101, 100) == "a" * 99 + "…"


def test_the_reason_of_a_refusal_can_be_sent_and_is_short() -> None:
    refused = refusal(with_manifest(MANIFEST + f'"\\uD83D\\u202E{"x" * 5000}": 1\n'))

    assert len(str(refused)) <= 500
    str(refused).encode()


def test_the_fingerprint_is_of_the_files_and_not_of_the_zip_file(
    tmp_path: Path,
) -> None:
    files = package_files()
    fingerprint = read_upload(zipped(files)).fingerprint

    assert read_upload(zipped(files, "other/", ZIP_STORED)).fingerprint == fingerprint
    changed = {**files, "renderer.py": code_that_leaves(tmp_path)}
    assert read_upload(zipped(changed)).fingerprint != fingerprint
    renamed = {**files, "notes.txt": ""}
    assert read_upload(zipped(renamed)).fingerprint != fingerprint

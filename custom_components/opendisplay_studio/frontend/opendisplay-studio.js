//#region src/home-assistant-elements.ts
var e = "partial-panel-resolver", t = "lovelace", n = async (n, r) => {
	if (!n.get("ha-form")) {
		await n.whenDefined(e);
		try {
			let n = r(e), i = {
				component_name: t,
				url_path: t
			};
			await n._getRoutes?.({ [t]: i }).routes[t].load?.();
		} catch {}
	}
}, r = (e, t) => `${e} × ${t}`, i = {
	common: {
		increase: "Increase",
		decrease: "Decrease",
		cancel: "Cancel",
		close: "Close",
		auto: "Auto",
		size: r,
		sizeInPixels: (e, t) => `${r(e, t)} px`,
		milliseconds: (e) => `${e.toFixed(1)} ms`
	},
	commands: {
		undo: "Undo",
		redo: "Redo",
		delete: "Delete",
		hide: "Hide",
		show: "Show",
		lock: "Lock",
		unlock: "Unlock",
		group: "Make group",
		ungroup: "Ungroup",
		enterGroup: "Enter group",
		exitGroup: "Exit group",
		deselect: "Deselect",
		copy: "Copy",
		cut: "Cut",
		paste: "Paste",
		pasteHere: "Paste here",
		duplicate: "Duplicate",
		rename: "Rename",
		bringToFront: "Bring to front",
		sendToBack: "Send to back",
		moveUp: "Move up",
		moveDown: "Move down",
		align: {
			left: "Align left edges",
			center: "Align centers horizontally",
			right: "Align right edges",
			top: "Align top edges",
			middle: "Align centers vertically",
			bottom: "Align bottom edges"
		},
		distribute: {
			horizontal: "Space out evenly, left to right",
			vertical: "Space out evenly, top to bottom"
		},
		save: "Save dashboard",
		toggleCode: "Switch between design and code",
		zoomIn: "Zoom in",
		zoomOut: "Zoom out",
		zoomReset: "Reset zoom",
		showShortcuts: "Keyboard shortcuts",
		nudge: {
			left: "Nudge left",
			right: "Nudge right",
			up: "Nudge up",
			down: "Nudge down"
		}
	},
	app: {
		exportFailed: "Could not export the dashboard",
		importFailed: "Could not read the file",
		fileTooLarge: (e) => `The file is too large. A dashboard file can be at most ${e}.`,
		contentTooLarge: (e) => `The file holds too much. The dashboard in it can be at most ${e}.`,
		fileTooDeep: "The file is nested too deeply to be a dashboard",
		notAJsonFile: "The file is not a JSON file",
		notAYamlFile: "The file is not a YAML file",
		numberNotFinite: "The file has a number that is too large or is not a number",
		fileIsBasic: "The file holds a Basic dashboard, and this one is Advanced. Use Import in the list of dashboards to make a new dashboard from it.",
		fileIsAdvanced: "The file holds an Advanced dashboard, and this one is Basic. Use Import in the list of dashboards to make a new dashboard from it.",
		fileHasNoMode: "The file comes from an older version of Studio and does not say which editor it is for, so it cannot replace a Basic dashboard. Use Import in the list of dashboards to make a new Advanced dashboard from it.",
		fileLostGrid: "The file comes from an older version of Studio, which did not save the grid of a Basic dashboard. Use Import in the list of dashboards to make a new Advanced dashboard from it.",
		addressStays: "A widget uses a web address by default, so the address cannot be left out. Import the file again and keep it, or cancel.",
		entityDoesNotFit: "An entity you chose does not fit everything that uses it. Nothing was imported. Import the file again and choose another one.",
		entityNotHere: "An entity you chose is no longer in Home Assistant. Nothing was imported. Import the file again.",
		choiceNotInFile: "The choices do not match the file. Import it again.",
		tooManyAddresses: (e) => `The file has more than ${e} different web addresses. Nobody can check so many, so it cannot be imported.`,
		imported: (e) => `Imported ${e} elements`,
		loading: "Loading OpenDisplay Studio…",
		loadFailed: "Could not load OpenDisplay Studio",
		createFailed: "Could not create the dashboard",
		sentToDevice: "Sent to the device",
		sendFailed: "Could not send the dashboard to the device",
		saveFailed: "Could not save the dashboard",
		dashboardChanged: "This dashboard was changed or deleted somewhere else. Reload the page to see how it is now.",
		newerLoaded: "This dashboard was saved somewhere else in the meantime, so your change was not saved. You see the newest version now. Check it and make your change again.",
		newerIsBroken: "This dashboard was saved somewhere else in the meantime, so your change was not saved. The newest version cannot be opened here. Select it to see what you can do.",
		deleteFailed: "Could not delete the dashboard",
		renameFailed: "Could not rename the dashboard",
		duplicateFailed: "Could not duplicate the dashboard",
		settingsFailed: "Could not update dashboard settings",
		previewFailed: "Could not render the preview",
		renameEmpty: "Dashboard name cannot be empty",
		discardChanges: "Discard unsaved dashboard changes?",
		unsupportedPrimitive: (e) => `Unsupported primitive type: ${e || "(empty)"}`,
		confirmRemoval: "Confirm removal",
		deleteElementTitle: (e) => `Delete ${e}?`,
		deleteElementsTitle: (e) => `Delete ${e} elements?`,
		deleteContainerBody: "This removes the container and everything in it. You can restore it with Undo.",
		deleteElementBody: "This removes the element from the dashboard. You can restore it with Undo.",
		deleteElement: "Delete element"
	},
	conflict: {
		eyebrow: "Not saved",
		newerTitle: "There is a newer version",
		newerBody: (e) => `This dashboard was saved somewhere else after you opened it${e && ` (${e})`}. What do you want to do with your changes?`,
		brokenBody: (e, t) => `This dashboard was saved somewhere else after you opened it${e && ` (${e})`}. The newer version cannot be opened here: ${t}`,
		deletedTitle: "This dashboard was deleted",
		deletedBody: "It was deleted somewhere else after you opened it. Your version is only in this window now.",
		open: "Open the newer version",
		openHelp: "Your unsaved changes here are lost.",
		copy: "Save mine as a copy",
		copyHelp: "Both versions are kept. You go on in the copy.",
		copyDeletedHelp: "Your version becomes a new dashboard.",
		overwrite: "Overwrite the newer version",
		overwriteHelp: "What was saved somewhere else stays in the earlier versions.",
		keepEditing: "Keep editing",
		changedAgain: "The dashboard was saved somewhere else once more, so nothing was overwritten.",
		savedAsCopy: (e) => `Saved as “${e}”`
	},
	versions: {
		title: "Earlier versions",
		hint: "Studio keeps the last 10 saved versions. Going back is saved as a new version, so nothing is lost. The pictures use the data of right now, not of back then.",
		current: (e) => `The version in use was saved ${e}.`,
		list: "Earlier versions, newest first",
		empty: "There are no earlier versions yet. Studio keeps one each time you save a change.",
		loading: "Loading the versions…",
		loadFailed: "Could not load the earlier versions",
		unreadable: "The earlier versions cannot be read. The dashboard itself is not affected.",
		drawing: "Drawing…",
		picture: (e) => `Picture of the version of ${e}`,
		noPicture: "No picture",
		noTime: "Time unknown",
		broken: "Cannot be used any more:",
		restore: "Go back to this version",
		restoreLabel: (e) => `Go back to this version, saved ${e}`,
		restored: (e) => `The dashboard is now as it was saved ${e}. The version before is at the top of the list.`,
		restoreFailed: "Could not go back to this version",
		changedMeanwhile: "The dashboard was saved somewhere else in the meantime, so nothing was changed. You see the newest list now. Please choose again.",
		discardChanges: "This dashboard is open with changes you have not saved. They are lost if you go back to an earlier version. Go back anyway?",
		close: "Close"
	},
	gallery: {
		title: "Dashboards",
		count: (e) => `${e} ${e === 1 ? "dashboard" : "dashboards"}`,
		newDashboard: "New dashboard",
		importDashboard: "Import",
		importTitle: "Make a new dashboard from a dashboard file",
		settings: "Settings",
		addDashboard: "Add dashboard",
		filters: "Dashboard filters",
		search: "Search dashboards",
		searchPlaceholder: "Search dashboards…",
		sort: "Sort",
		sortDashboards: "Sort dashboards",
		sortUpdated: "Last updated",
		sortName: "Name A–Z",
		savedDashboards: "Saved dashboards",
		noResults: "No dashboards found",
		noResultsHint: "Try a different search.",
		updated: (e) => `Updated ${e}`,
		open: (e) => `Open dashboard ${e}`,
		actionsFor: (e) => `Dashboard actions for ${e}`,
		menuFor: (e) => `Actions for ${e}`,
		renameField: (e) => `Rename dashboard ${e}`,
		menu: {
			rename: "Rename",
			duplicate: "Duplicate",
			settings: "Display Settings",
			versions: "Earlier versions",
			delete: "Delete"
		},
		broken: {
			status: "Broken",
			count: (e) => `${e} broken`,
			unnamed: "Dashboard without a name",
			open: (e) => `What is wrong with ${e}`,
			hint: "Cannot be opened. Select to see what you can do.",
			title: "This dashboard cannot be opened",
			kept: "It no longer fits your widgets or this version of OpenDisplay Studio. Nothing is lost: it is stored exactly as you saved it, but it cannot be shown, edited, or sent.",
			reason: "What does not fit:",
			recover: "If you updated or replaced a widget, put the earlier version back. Then go to Settings, open Widgets, and select Reload widgets. The dashboard comes back on its own.",
			versions: "Or go back to an earlier version that still works:",
			copy: "You can also save an exact copy as a backup or to ask for help, or delete the dashboard. Import cannot read this copy.",
			export: "Export exact copy"
		},
		deleteTitle: "Delete dashboard?",
		deleteBody: "and all of its elements will be permanently removed.",
		deleteWarning: "Its earlier versions are deleted too. This action cannot be undone.",
		deleteAction: "Delete dashboard",
		deleting: "Deleting…",
		settingsTitle: "Display settings",
		settingsSave: "Save changes",
		saving: "Saving…"
	},
	newDashboard: {
		title: "New dashboard",
		subtitle: "Create a custom OpenDisplay canvas",
		startFrom: "Start from",
		sources: "Dashboard source",
		fromDevice: "From device",
		fromDeviceHint: "Size and colors",
		preset: "Predefined display",
		presetHint: "Pick a known display",
		customSize: "Custom size",
		customSizeHint: "Set size and colors",
		device: "Device",
		display: "Display",
		loadingDevices: "Looking for OpenDisplay devices…",
		noDevices: "No OpenDisplay devices found. Set up the OpenDisplay integration, or start from a predefined display.",
		deviceDetails: "Dashboard size and colors",
		colors: "Colors",
		create: "Create dashboard",
		previewLabel: "Display preview",
		turnLeft: "Turn 90° to the left",
		turnRight: "Turn 90° to the right",
		creating: "Creating…"
	},
	yamlFile: {
		invalid: (e) => `The file is not valid YAML. Look at line ${e}.`,
		otherVersion: "The file is not made for YAML 1.2, the version Studio reads",
		severalDocuments: "The file has more than one YAML document. Keep one dashboard in a file.",
		tooManyValues: "The file has too many values to be a dashboard",
		templateWithoutQuotes: (e) => `Line ${e} has a template without quotes. Put text with {{ }} or {% %} in quotes.`,
		repeatedKey: (e) => `Line ${e} repeats a name that is already used in the same place`,
		keyIsNotText: (e) => `Line ${e} has a name that is not text. Put it in quotes.`,
		tag: (e) => `Line ${e} has a YAML tag (!), which a dashboard file cannot use`,
		reference: (e) => `Line ${e} has a YAML reference (*). Write out what it stands for.`
	},
	header: {
		exportDashboard: "Export",
		exportTitle: "Download this dashboard as a file",
		exportAs: "Export as",
		formats: {
			json: "JSON file",
			yaml: "YAML file"
		},
		importDashboard: "Import",
		importTitle: "Replace the elements with those of a dashboard file",
		studio: "OpenDisplay Studio",
		dashboards: "Dashboards",
		name: "Dashboard name",
		view: "Dashboard view",
		design: "Design",
		code: "Code",
		setDraft: "Set Draft",
		setReady: "Set Ready",
		sendToDevice: "Send to device",
		sendingToDevice: "Sending…",
		save: "Save",
		saving: "Saving…",
		help: "Keyboard shortcuts"
	},
	library: {
		sections: {
			text: "Text",
			shapes: "Shapes",
			media: "Icons & media",
			data: "Data",
			debug: "Tools"
		},
		collapseSection: (e) => `Collapse ${e}`,
		expandSection: (e) => `Expand ${e}`,
		title: "Library",
		heading: "Elements",
		expand: "Expand element catalog",
		collapse: "Collapse element catalog",
		search: "Search widgets and primitives",
		searchPlaceholder: "Search elements…",
		widgets: "Widgets",
		primitives: "Primitives",
		containers: "Containers",
		container: "Container",
		containerHint: "Holds other elements and moves them together.",
		noWidgets: "No matching widgets",
		reloadWidgets: "Reload widgets",
		userWidget: "user",
		widgetErrors: (e) => `${e} widget ${e === 1 ? "package" : "packages"} could not be loaded`,
		widgetsReloaded: (e, t) => t === 0 ? `Widgets reloaded — ${e} loaded` : `Widgets reloaded — ${e} loaded, ${t} failed`,
		reloadFailed: "Could not reload the widgets",
		noMatches: "No matching elements",
		entryHint: (e) => `${e} Click or drag to add.`
	},
	shortcuts: {
		eyebrow: "Help",
		title: "Keyboard shortcuts",
		open: "Keyboard shortcuts",
		groups: {
			edit: "Edit",
			arrange: "Arrange",
			group: "Groups",
			view: "View",
			history: "History"
		}
	},
	structure: {
		title: "Structure",
		heading: "Elements",
		collapse: "Collapse inspector",
		empty: "Drag widgets or primitives onto the canvas.",
		widget: "Widget",
		reorderTitle: "Reorder layer",
		reorder: (e) => `Reorder ${e}`,
		root: (e) => `Root (${e} ${e === 1 ? "widget" : "widgets"})`,
		rootName: "Root",
		breadcrumb: "Group being edited",
		exit: "Exit",
		container: "Container",
		group: "Group",
		groupBadge: "Group",
		search: "Search layers",
		searchPlaceholder: "Search layers…",
		rename: "Element name",
		collapseRow: (e) => `Collapse ${e}`,
		expandRow: (e) => `Expand ${e}`
	},
	inspector: {
		advanced: "Advanced",
		reset: "reset",
		resetTitle: (e) => `Reset ${e} to the defaults`,
		changed: "Changed from the default",
		alignInParent: "Align in Parent",
		expand: "Expand inspector",
		rail: "Layers",
		resize: "Resize inspector",
		dashboard: "Dashboard",
		dashboardHint: "Working area settings",
		workingAreaHelp: "Padding defines the editable safe area. Snap aligns movement and resizing to pixel increments.",
		layout: "Layout",
		widgetSettings: "Widget settings",
		background: "Background",
		backgroundEnabled: "Background",
		backgroundFill: "Fill",
		backgroundOutline: "Outline",
		backgroundWidth: "Outline width",
		backgroundRadius: "Corner radius",
		kindContainer: "Container",
		kindGroup: "Group",
		groupedChip: "Grouped",
		selectedElements: (e) => `${e} elements`,
		selectionHint: "Move, hide, lock or delete them together. Group them to keep them as one.",
		boundingBox: "Bounding box",
		dataSources: "Data sources",
		widgetMissing: (e) => `The widget ${e} is not installed. It keeps its settings and draws again once the package returns.`,
		appearance: "Appearance",
		diagnostics: "Render diagnostics",
		locked: "Position is locked",
		unlock: "Unlock",
		unlockElement: "Unlock element position",
		kindWidget: "Widget",
		kindPrimitive: "ODL primitive",
		subtitle: (e, t) => `${e} · ${t ? "position locked" : "editable"}`,
		metrics: {
			queue: "Queue",
			data: "Data",
			compile: "Compile",
			render: "Render",
			encode: "Encode",
			total: "Total"
		}
	},
	expression: {
		toggleLabel: (e) => `Expression for ${e}`,
		toggleTooltip: "Expression (or type {)",
		placeholder: "{{ states('sensor.example') }}",
		visibleLabel: "Visible",
		alwaysVisible: "Always shown",
		positionLocked: (e) => `Position is driven by an expression (${e})`,
		scalingLocked: (e) => `The group cannot be resized: ${e} has a position or size driven by an expression`,
		cornerFields: "Edit corners",
		derivedFields: "Edit position and size"
	},
	canvas: {
		rendering: "Rendering…",
		menuLabel: "Canvas actions",
		enterGroupHint: "Enter / double-click to edit",
		previewAlt: "Authoritative rendered display preview",
		hidden: "Hidden",
		layers: (e) => `${e} layers`,
		padding: (e) => `Padding ${e}px`,
		snap: (e) => `Snap ${e}px`,
		arrangeLabel: "Arrange the selection",
		alignToSelection: "Align to the selection",
		alignToParent: "Align to the container or the working area",
		grid: "Grid",
		gridTitle: "Show the dots of the snap grid",
		pan: "Pan",
		panTitle: "Pan: the wheel moves the view; Ctrl + wheel zooms. Off: the wheel zooms.",
		addPoint: (e, t) => `Add a point to ${e} after point ${t}`,
		pointHandle: (e, t) => `Move point ${t} of ${e}`,
		rotateHandle: (e) => `Rotate ${e}`,
		resizeHandle: (e, t) => `Resize ${e} from ${t}`,
		sides: {
			nw: "north west",
			n: "north",
			ne: "north east",
			e: "east",
			se: "south east",
			s: "south",
			sw: "south west",
			w: "west"
		}
	},
	zoom: {
		out: "Zoom out",
		in: "Zoom in",
		reset: "Reset",
		fit: "Fit",
		preset: (e) => `${e}×`
	},
	code: {
		eyebrow: "Generated output",
		title: "Generated ODL YAML",
		description: "Read-only output generated from the current dashboard.",
		copyLabel: "Copy generated ODL YAML",
		yaml: "Generated ODL YAML",
		copy: {
			idle: "Copy YAML",
			copied: "Copied",
			failed: "Copy failed"
		},
		status: {
			idle: "",
			copied: "YAML copied to clipboard",
			failed: "Clipboard access failed"
		}
	},
	fields: {
		anchor: "Anchor",
		name: "Dashboard name",
		rotation: "Rotation",
		resolution: "Resolution",
		width: "Width",
		height: "Height",
		palette: "Palette",
		background: "Background",
		advanced: "Advanced display options",
		padding: "Outer padding",
		snapSize: "Snap size",
		mediaAsDesigned: "Media Source picture as designed",
		mediaAsDesignedHelp: (e) => e === 0 ? "The picture of the Media Source is the same either way: this dashboard is not turned." : [
			"The picture of the Media Source keeps the orientation you see in the designer,",
			"which suits a preview or a card. It is not turned for the display, so to show",
			`it with opendisplay.upload_image set rotation to ${e}.`,
			"Left off, the picture is turned for the display.",
			"What the editor sends to a device is always turned for it."
		].join(" "),
		x: "X",
		y: "Y",
		innerPadding: "Inner padding"
	},
	customDisplay: {
		manufacturer: "Custom",
		name: "Custom display"
	},
	rotations: {
		0: "0°",
		90: "90°",
		180: "180°",
		270: "270°"
	},
	anchors: {
		lt: "Top left",
		mt: "Top center",
		rt: "Top right",
		lm: "Middle left",
		mm: "Center",
		rm: "Middle right",
		lb: "Bottom left",
		mb: "Bottom center",
		rb: "Bottom right"
	},
	iconPicker: {
		noMatch: "No icons found",
		search: "Search icons…",
		none: "No icons found",
		add: "Add icon",
		remove: "Remove icon",
		left: "Move left",
		right: "Move right",
		empty: "No icon"
	},
	pointsField: {
		x: "X",
		y: "Y",
		add: "Add point",
		remove: (e) => `Remove point ${e}`
	},
	fontField: {
		choose: "Choose a font",
		loading: "Loading fonts…",
		missing: (e) => `${e} (not installed)`
	},
	settings: {
		title: "Settings",
		subtitle: "Fonts, widgets and a look at your dashboards",
		open: "Open settings",
		back: "Back to dashboards",
		sections: "Settings sections",
		tabs: {
			overview: "Overview",
			fonts: "Fonts",
			widgets: "Widgets"
		},
		soon: "Coming soon",
		about: {
			overview: "A look at what you have built so far.",
			fonts: "Fonts decide how every text is drawn. Install a font once, then pick it in any Font field of an element or a widget.",
			widgets: "Widgets read your entities, calendars and forecasts and draw them for you. Packages in the widgets folder show up here."
		},
		abilities: {
			install: "Install",
			preview: "Preview",
			remove: "Remove",
			reload: "Reload",
			add: "Add a package",
			switch: "Turn on or off"
		},
		overview: {
			dashboards: "Dashboards",
			elements: "Elements placed",
			widgetsInstalled: "Widgets installed",
			fontsInstalled: "Fonts installed",
			mostUsed: "Widgets in your dashboards",
			noneUsed: "No widget is on a dashboard yet.",
			times: (e) => `${e}×`
		},
		fonts: {
			install: "Install font",
			installing: "Installing…",
			dropHint: "Drop .ttf or .otf files here",
			limit: (e) => `Up to ${e} each`,
			bundled: "Comes with OpenDisplay",
			unused: "Not used",
			usedIn: (e) => `Used in ${e} ${e === 1 ? "dashboard" : "dashboards"}`,
			noPreview: "No preview",
			sample: "Aa Zażółć gęślą 0123",
			list: "Installed fonts",
			remove: (e) => `Remove ${e}`,
			removeTitle: (e) => `Remove ${e}?`,
			removeUnusedBody: "The font file is deleted. You can install it again at any time.",
			removeUsedBody: (e, t) => `It is used in ${e} ${e === 1 ? "dashboard" : "dashboards"}: ${t}. Their text is drawn with the default font until you install it again.`,
			removeAction: "Remove font",
			eyebrow: "Fonts",
			installFailed: "Could not install the font",
			removeFailed: "Could not remove the font",
			loadFailed: "Could not load the fonts",
			notFontFile: (e) => `${e} is not a .ttf or .otf file`,
			errors: {
				invalid_font: "That file is not a font the renderer can read",
				unsupported_type: "Only .ttf and .otf files can be installed",
				invalid_size: "A font file must not be empty or larger than 2 MB",
				invalid_name: "That file name cannot be used for a font",
				font_exists: "A font with that name is already installed",
				reserved_name: "That name belongs to a font that comes with OpenDisplay",
				font_in_use: "Dashboards still use that font",
				bundled_font: "A font that comes with OpenDisplay cannot be removed",
				not_found: "That font is not installed"
			}
		},
		widgets: {
			upload: "Add package",
			noPreview: "No picture yet",
			reload: "Reload widgets",
			builtin: "Built in",
			custom: "Yours",
			version: (e) => `Version ${e}`,
			defaultSize: "Default size",
			errors: "Packages that did not load",
			list: "Installed widgets"
		}
	},
	dashboardStatus: {
		draft: "Draft",
		ready: "Ready"
	},
	rangesField: {
		from: "From",
		color: "Color",
		add: "Add range",
		remove: (e) => `Remove range ${e}`,
		hint: "Each range lasts until the next one starts. The first starts at the lowest value."
	},
	seriesField: {
		entity: "Entity",
		settings: "Line settings",
		add: "Add series",
		remove: (e) => `Remove series ${e}`
	},
	importDialog: {
		eyebrow: "Import",
		heading: "Import a dashboard",
		replaces: "Importing replaces the elements of this dashboard. It takes over the language too, if the file has one. The name, status and display settings stay.",
		replacesBasic: "Importing replaces the grid and all widgets of this dashboard. It takes over the language too, if the file has one. The name, status and display settings stay.",
		gridLost: {
			title: "The grid cannot be restored",
			help: "The file comes from an older version of Studio, which did not save the grid of a Basic dashboard. The import makes an Advanced dashboard with every widget where it was."
		},
		missingWidgets: {
			title: "Widgets that are not installed",
			help: "They stay in the dashboard and show a placeholder until you install them."
		},
		missingFonts: {
			title: "Fonts that are not installed",
			help: "Text in these fonts is drawn in another font until you add them in the settings."
		},
		entities: {
			heading: "Choose your entities",
			nothingToChoose: "Check the entities",
			help: "The file has the entities of whoever made it. Choose yours instead. A field you leave empty keeps the entity of the file, and you can change it later.",
			slotsHelp: "The dashboard needs these from your home. What you leave empty stays empty, and you can fill it later.",
			yours: "Your entity",
			missing: "This entity is not in your Home Assistant.",
			exists: (e) => `You have this one too: ${e}`,
			usedBy: (e) => `Used by: ${e}`,
			upTo: (e) => `You can choose up to ${e}.`,
			nothingFits: "You have no entity that fits everything that uses this. It stays as it is.",
			templatesTitle: "Templates",
			templatesHelp: "These templates use entities too. If you choose another entity above, it is replaced here as well.",
			inTemplate: (e) => `Entities in it: ${e}`,
			unclear: "Check this one yourself after the import. It may use entities, devices or areas in a way Studio cannot change, so that part stays as it is.",
			unknownFilter: "Studio does not know one of the filters for what fits here, so it cannot offer you anything. It stays as it is. Check it yourself after the import.",
			unclearWidgets: (e) => `Check these widgets yourself after the import. They use something else of a home, such as a device or an area, and keep what the file has: ${e}`,
			tooMany: "There are too many entities or templates to ask you about each. The dashboard is imported with the entities of the file. Check it yourself after the import.",
			notInstalled: (e) => `These widgets are not installed, so Studio cannot tell which entities they use. They keep what the file has: ${e}`,
			next: "Next",
			back: "Back",
			skip: "Skip"
		},
		webAddresses: {
			title: "Pictures from the web",
			help: "The dashboard can load these addresses each time it is drawn. Their servers can see that, and your home's internet address. Each is shown with its server, which can send Studio on to another one. Leave out every address you do not trust. Nothing is loaded before you import.",
			usedBy: (e) => `Used by: ${e}`,
			template: "This is a template. It can send values from your Home Assistant to the server.",
			shortened: (e) => `The text goes on for ${e} more characters.`,
			leaveOut: "Leave out:",
			serverUnknown: "Server not known",
			otherServerUnknown: "Maybe another server, not known",
			leaveAllOut: "Leave out all",
			keepAll: "Keep all",
			imagesLeftOut: (e) => `These images are left out of the dashboard: ${e}`,
			optionsLeftOut: (e) => `These widgets stay, without the setting that has the address: ${e}`
		},
		adjusted: "The file was made for a larger display, so some elements were made smaller or moved nearer. Move them where you want after the import.",
		colorsTitle: "The file was made for another set of colors",
		colorsHelp: "Choose a color of this dashboard for each color the file uses. Colors both have are kept.",
		confirm: "Import"
	},
	imagePicker: {
		address: "Address or path",
		media: "Choose from media",
		entity: "Camera or image entity",
		hint: "A file of the media browser (local media, Image upload and other sources that are a file on this server), a camera or image entity, or a web address. Streams and online services cannot be drawn.",
		unsupported: "Not a web address, a camera or image entity, a media source, or a file of /local or /media.",
		empty: "No image"
	},
	colors: {
		clear: "Clear color",
		none: "None",
		accent: "Accent",
		gray: (e) => `Gray ${e}`,
		names: {
			black: "Black",
			white: "White",
			red: "Red",
			yellow: "Yellow",
			blue: "Blue",
			green: "Green",
			orange: "Orange"
		}
	},
	palettes: {
		bw: "Black / white",
		bwr: "Black / white / red",
		bwy: "Black / white / yellow",
		bwry: "Black / white / red / yellow",
		spectra6: "Spectra 6 · black / white / red / yellow / blue / green",
		seven_color: "Seven colors · Spectra 6 and orange",
		grayscale4: "Grayscale · 4 levels",
		grayscale16: "Grayscale · 16 levels"
	},
	basic: {
		modeTitle: "Editor",
		basic: "Basic",
		basicHint: "A grid of regions, a widget in each.",
		advanced: "Advanced",
		advancedHint: "Place every element freely.",
		badgeBasic: "Basic",
		badgeAdvanced: "Advanced",
		stepsLabel: "Editor steps",
		stepLayout: "Layout",
		stepWidgets: "Widgets",
		widgetsHeading: "Widgets",
		layoutTitle: "Layout",
		layoutHeading: "Regions",
		readyMadeHeading: "Ready-made layouts",
		readyMade: {
			"one-region": "One region",
			"two-columns": "Two columns",
			"two-rows": "Two rows",
			"three-columns": "Three columns",
			"three-rows": "Three rows",
			"two-by-two": "Two by two",
			"large-top": "Large on top",
			"large-bottom": "Large at the bottom",
			"large-left": "Large on the left",
			"large-right": "Large on the right"
		},
		leftOutTitle: (e) => e === 1 ? "One widget does not fit" : `${e} widgets do not fit`,
		leftOutBody: (e) => e === 1 ? "The new layout has too few regions. This widget will be removed. You can restore it with Undo." : "The new layout has too few regions. These widgets will be removed. You can restore them with Undo.",
		changeLayout: "Change layout",
		gridHeading: "Grid",
		columns: "Columns",
		rows: "Rows",
		gap: "Gap",
		regionsHeading: "Regions",
		regionsHint: "Click one cell, then another, to join the cells between them into a region. Double-click a region to remove it.",
		joinStarted: "Click a second cell to finish the region.",
		joinInvalid: "That would cut a region in two.",
		cancelJoin: "Cancel",
		regionCount: (e) => `${e} ${e === 1 ? "region" : "regions"}`,
		cell: (e, t) => `Cell in row ${e} and column ${t}`,
		regionSize: (e, t) => `${e}×${t} region`,
		region: (e) => `Region ${e}`,
		emptyRegion: "Empty region",
		emptyRegionHint: "Pick a widget from the list.",
		noEmptyRegion: "Every region already holds a widget.",
		layoutStepHint: "Draw the regions first, then fill them on the Widgets tab.",
		widgetsStepHint: "Drag a widget into a region, or click one to fill the selected region."
	}
}, a = {
	common: {
		increase: "Erhöhen",
		decrease: "Verringern",
		cancel: "Abbrechen",
		close: "Schließen"
	},
	commands: {
		group: "Gruppieren",
		ungroup: "Gruppierung aufheben",
		enterGroup: "Gruppe betreten",
		exitGroup: "Gruppe verlassen",
		deselect: "Auswahl aufheben",
		copy: "Kopieren",
		cut: "Ausschneiden",
		paste: "Einfügen",
		pasteHere: "Hier einfügen",
		duplicate: "Duplizieren",
		rename: "Umbenennen",
		save: "Dashboard speichern",
		toggleCode: "Zwischen Entwurf und Code wechseln",
		zoomIn: "Vergrößern",
		zoomOut: "Verkleinern",
		zoomReset: "Zoom zurücksetzen",
		showShortcuts: "Tastenkürzel",
		nudge: {
			left: "Nach links schieben",
			right: "Nach rechts schieben",
			up: "Nach oben schieben",
			down: "Nach unten schieben"
		},
		undo: "Rückgängig",
		redo: "Wiederholen",
		delete: "Löschen",
		hide: "Ausblenden",
		show: "Einblenden",
		lock: "Sperren",
		unlock: "Entsperren",
		bringToFront: "In den Vordergrund",
		sendToBack: "In den Hintergrund",
		moveUp: "Eine Ebene nach vorn",
		moveDown: "Eine Ebene nach hinten",
		align: {
			left: "Linksbündig ausrichten",
			center: "Horizontal zentrieren",
			right: "Rechtsbündig ausrichten",
			top: "Oben ausrichten",
			middle: "Vertikal zentrieren",
			bottom: "Unten ausrichten"
		},
		distribute: {
			horizontal: "Gleichmäßig verteilen, von links nach rechts",
			vertical: "Gleichmäßig verteilen, von oben nach unten"
		}
	},
	app: {
		deleteElementsTitle: (e) => `${e} Elemente löschen?`,
		deleteContainerBody: "Das entfernt den Container und alles darin. Mit „Rückgängig“ lässt es sich wiederherstellen.",
		exportFailed: "Das Dashboard konnte nicht exportiert werden",
		importFailed: "Die Datei konnte nicht gelesen werden",
		fileTooLarge: (e) => `Die Datei ist zu groß. Eine Dashboard-Datei darf höchstens ${e} groß sein.`,
		contentTooLarge: (e) => `Die Datei enthält zu viel. Das Dashboard darin darf höchstens ${e} groß sein.`,
		fileTooDeep: "Die Datei ist zu tief verschachtelt für ein Dashboard",
		notAJsonFile: "Die Datei ist keine JSON-Datei",
		notAYamlFile: "Die Datei ist keine YAML-Datei",
		numberNotFinite: "Die Datei enthält eine Zahl, die zu groß oder keine Zahl ist",
		fileIsBasic: "Die Datei enthält ein einfaches Dashboard, dieses ist ein erweitertes. Erstelle daraus ein neues Dashboard mit „Importieren“ in der Liste der Dashboards.",
		fileIsAdvanced: "Die Datei enthält ein erweitertes Dashboard, dieses ist ein einfaches. Erstelle daraus ein neues Dashboard mit „Importieren“ in der Liste der Dashboards.",
		fileHasNoMode: "Die Datei stammt aus einer älteren Version von Studio und sagt nicht, für welchen Editor sie ist. Sie kann daher kein einfaches Dashboard ersetzen. Erstelle daraus ein neues erweitertes Dashboard mit „Importieren“ in der Liste der Dashboards.",
		fileLostGrid: "Die Datei stammt aus einer älteren Version von Studio, die das Raster eines einfachen Dashboards nicht gespeichert hat. Erstelle daraus ein neues erweitertes Dashboard mit „Importieren“ in der Liste der Dashboards.",
		addressStays: "Ein Widget verwendet von sich aus eine Webadresse, daher lässt sie sich nicht weglassen. Importiere die Datei noch einmal und behalte die Adresse, oder brich ab.",
		entityDoesNotFit: "Eine gewählte Entität passt nicht zu allem, was sie verwendet. Es wurde nichts importiert. Importiere die Datei noch einmal und wähle eine andere.",
		entityNotHere: "Eine gewählte Entität gibt es nicht mehr in Home Assistant. Es wurde nichts importiert. Importiere die Datei noch einmal.",
		choiceNotInFile: "Die Auswahl passt nicht zur Datei. Importiere sie noch einmal.",
		tooManyAddresses: (e) => `Die Datei hat mehr als ${e} verschiedene Webadressen. So viele kann niemand prüfen, daher lässt sie sich nicht importieren.`,
		imported: (e) => `${e} Elemente importiert`,
		loading: "OpenDisplay Studio wird geladen…",
		loadFailed: "OpenDisplay Studio konnte nicht geladen werden",
		createFailed: "Das Dashboard konnte nicht erstellt werden",
		sentToDevice: "An das Gerät gesendet",
		sendFailed: "Das Dashboard konnte nicht an das Gerät gesendet werden",
		saveFailed: "Das Dashboard konnte nicht gespeichert werden",
		dashboardChanged: "Dieses Dashboard wurde an anderer Stelle geändert oder gelöscht. Lade die Seite neu, um den aktuellen Stand zu sehen.",
		newerLoaded: "Dieses Dashboard wurde inzwischen an anderer Stelle gespeichert, daher wurde deine Änderung nicht gespeichert. Du siehst jetzt die neueste Version. Prüfe sie und mache deine Änderung noch einmal.",
		newerIsBroken: "Dieses Dashboard wurde inzwischen an anderer Stelle gespeichert, daher wurde deine Änderung nicht gespeichert. Die neueste Version lässt sich hier nicht öffnen. Wähle sie aus, um zu sehen, was du tun kannst.",
		deleteFailed: "Das Dashboard konnte nicht gelöscht werden",
		renameFailed: "Das Dashboard konnte nicht umbenannt werden",
		duplicateFailed: "Das Dashboard konnte nicht dupliziert werden",
		settingsFailed: "Die Dashboard-Einstellungen konnten nicht aktualisiert werden",
		previewFailed: "Die Vorschau konnte nicht gerendert werden",
		renameEmpty: "Der Dashboard-Name darf nicht leer sein",
		discardChanges: "Ungespeicherte Änderungen am Dashboard verwerfen?",
		unsupportedPrimitive: (e) => `Nicht unterstützter Primitiv-Typ: ${e || "(leer)"}`,
		confirmRemoval: "Entfernen bestätigen",
		deleteElementTitle: (e) => `${e} löschen?`,
		deleteElementBody: "Das Element wird aus dem Dashboard entfernt. Mit Rückgängig kannst du es wiederherstellen.",
		deleteElement: "Element löschen"
	},
	conflict: {
		eyebrow: "Nicht gespeichert",
		newerTitle: "Es gibt eine neuere Version",
		newerBody: (e) => `Dieses Dashboard wurde an anderer Stelle gespeichert, nachdem du es geöffnet hast${e && ` (${e})`}. Was soll mit deinen Änderungen geschehen?`,
		brokenBody: (e, t) => `Dieses Dashboard wurde an anderer Stelle gespeichert, nachdem du es geöffnet hast${e && ` (${e})`}. Die neuere Version lässt sich hier nicht öffnen: ${t}`,
		deletedTitle: "Dieses Dashboard wurde gelöscht",
		deletedBody: "Es wurde an anderer Stelle gelöscht, nachdem du es geöffnet hast. Deine Version gibt es nur noch in diesem Fenster.",
		open: "Neuere Version öffnen",
		openHelp: "Deine ungespeicherten Änderungen hier gehen verloren.",
		copy: "Meine Version als Kopie speichern",
		copyHelp: "Beide Versionen bleiben erhalten. Du machst in der Kopie weiter.",
		copyDeletedHelp: "Deine Version wird zu einem neuen Dashboard.",
		overwrite: "Neuere Version überschreiben",
		overwriteHelp: "Was an anderer Stelle gespeichert wurde, bleibt in den früheren Versionen.",
		keepEditing: "Weiter bearbeiten",
		changedAgain: "Das Dashboard wurde noch einmal an anderer Stelle gespeichert, daher wurde nichts überschrieben.",
		savedAsCopy: (e) => `Als „${e}“ gespeichert`
	},
	versions: {
		title: "Frühere Versionen",
		hint: "Studio behält die letzten 10 gespeicherten Versionen. Wenn du zurückkehrst, wird das als neue Version gespeichert, es geht also nichts verloren. Die Bilder zeigen die Daten von jetzt, nicht die von damals.",
		current: (e) => `Die aktuelle Version wurde am ${e} gespeichert.`,
		list: "Frühere Versionen, neueste zuerst",
		empty: "Es gibt noch keine früheren Versionen. Studio behält jedes Mal eine, wenn du eine Änderung speicherst.",
		loading: "Versionen werden geladen…",
		loadFailed: "Die früheren Versionen konnten nicht geladen werden",
		unreadable: "Die früheren Versionen lassen sich nicht lesen. Das Dashboard selbst ist nicht betroffen.",
		drawing: "Wird gezeichnet…",
		picture: (e) => `Bild der Version vom ${e}`,
		noPicture: "Kein Bild",
		noTime: "Zeit unbekannt",
		broken: "Lässt sich nicht mehr verwenden:",
		restore: "Zu dieser Version zurückkehren",
		restoreLabel: (e) => `Zu dieser Version zurückkehren, gespeichert am ${e}`,
		restored: (e) => `Das Dashboard ist jetzt wieder so, wie es am ${e} gespeichert wurde. Die Version davor steht oben in der Liste.`,
		restoreFailed: "Die Rückkehr zu dieser Version ist fehlgeschlagen",
		changedMeanwhile: "Das Dashboard wurde inzwischen an anderer Stelle gespeichert, daher wurde nichts geändert. Du siehst jetzt die neueste Liste. Bitte wähle noch einmal.",
		discardChanges: "Dieses Dashboard ist mit Änderungen geöffnet, die du nicht gespeichert hast. Sie gehen verloren, wenn du zu einer früheren Version zurückkehrst. Trotzdem zurückkehren?",
		close: "Schließen"
	},
	gallery: {
		title: "Dashboards",
		count: (e) => `${e} ${e === 1 ? "Dashboard" : "Dashboards"}`,
		newDashboard: "Neues Dashboard",
		importDashboard: "Importieren",
		importTitle: "Ein neues Dashboard aus einer Dashboard-Datei erstellen",
		settings: "Einstellungen",
		addDashboard: "Dashboard hinzufügen",
		filters: "Dashboard-Filter",
		search: "Dashboards durchsuchen",
		searchPlaceholder: "Dashboards durchsuchen…",
		sort: "Sortieren",
		sortDashboards: "Dashboards sortieren",
		sortUpdated: "Zuletzt geändert",
		sortName: "Name A–Z",
		savedDashboards: "Gespeicherte Dashboards",
		noResults: "Keine Dashboards gefunden",
		noResultsHint: "Versuche eine andere Suche.",
		updated: (e) => `Geändert ${e}`,
		open: (e) => `Dashboard ${e} öffnen`,
		actionsFor: (e) => `Aktionen für Dashboard ${e}`,
		menuFor: (e) => `Aktionen für ${e}`,
		renameField: (e) => `Dashboard ${e} umbenennen`,
		menu: {
			rename: "Umbenennen",
			duplicate: "Duplizieren",
			settings: "Display-Einstellungen",
			versions: "Frühere Versionen",
			delete: "Löschen"
		},
		broken: {
			status: "Defekt",
			count: (e) => `${e} defekt`,
			unnamed: "Dashboard ohne Namen",
			open: (e) => `Was mit ${e} nicht stimmt`,
			hint: "Lässt sich nicht öffnen. Wähle es aus, um zu sehen, was du tun kannst.",
			title: "Dieses Dashboard lässt sich nicht öffnen",
			kept: "Es passt nicht mehr zu deinen Widgets oder zu dieser Version von OpenDisplay Studio. Nichts ist verloren: Es ist genau so gespeichert, wie du es gesichert hast, kann aber nicht angezeigt, bearbeitet oder gesendet werden.",
			reason: "Das passt nicht:",
			recover: "Wenn du ein Widget aktualisiert oder ersetzt hast, stelle die frühere Version wieder her. Öffne dann in den Einstellungen den Bereich Widgets und wähle „Widgets neu laden“. Das Dashboard kommt von selbst zurück.",
			versions: "Oder kehre zu einer früheren Version zurück, die noch funktioniert:",
			copy: "Du kannst auch eine genaue Kopie als Sicherung oder für eine Hilfeanfrage speichern oder das Dashboard löschen. Der Import kann diese Kopie nicht lesen.",
			export: "Genaue Kopie exportieren"
		},
		deleteTitle: "Dashboard löschen?",
		deleteBody: "und alle seine Elemente werden endgültig entfernt.",
		deleteWarning: "Auch die früheren Versionen werden gelöscht. Diese Aktion kann nicht rückgängig gemacht werden.",
		deleteAction: "Dashboard löschen",
		deleting: "Wird gelöscht…",
		settingsTitle: "Display-Einstellungen",
		settingsSave: "Änderungen speichern",
		saving: "Wird gespeichert…"
	},
	newDashboard: {
		title: "Neues Dashboard",
		subtitle: "Eine eigene OpenDisplay-Fläche erstellen",
		startFrom: "Beginnen mit",
		sources: "Dashboard-Quelle",
		fromDevice: "Von Gerät",
		fromDeviceHint: "Größe und Farben",
		preset: "Vordefiniertes Display",
		presetHint: "Ein bekanntes Display wählen",
		customSize: "Eigene Größe",
		customSizeHint: "Größe und Farben festlegen",
		device: "Gerät",
		display: "Display",
		loadingDevices: "OpenDisplay-Geräte werden gesucht…",
		noDevices: "Keine OpenDisplay-Geräte gefunden. Richte die OpenDisplay-Integration ein oder beginne mit einem vordefinierten Display.",
		deviceDetails: "Größe und Farben des Dashboards",
		colors: "Farben",
		create: "Dashboard erstellen",
		previewLabel: "Vorschau des Displays",
		turnLeft: "Um 90° nach links drehen",
		turnRight: "Um 90° nach rechts drehen",
		creating: "Wird erstellt…"
	},
	yamlFile: {
		invalid: (e) => `Die Datei ist kein gültiges YAML. Sieh dir Zeile ${e} an.`,
		otherVersion: "Die Datei ist nicht für YAML 1.2 gemacht, die Version, die Studio liest",
		severalDocuments: "Die Datei enthält mehr als ein YAML-Dokument. Eine Datei darf nur ein Dashboard enthalten.",
		tooManyValues: "Die Datei hat zu viele Werte für ein Dashboard",
		templateWithoutQuotes: (e) => `Zeile ${e} hat eine Vorlage ohne Anführungszeichen. Setze Text mit {{ }} oder {% %} in Anführungszeichen.`,
		repeatedKey: (e) => `Zeile ${e} wiederholt einen Namen, den es an derselben Stelle schon gibt`,
		keyIsNotText: (e) => `Zeile ${e} hat einen Namen, der kein Text ist. Setze ihn in Anführungszeichen.`,
		tag: (e) => `Zeile ${e} hat ein YAML-Tag (!), das in einer Dashboard-Datei nicht erlaubt ist`,
		reference: (e) => `Zeile ${e} hat einen YAML-Verweis (*). Schreibe aus, wofür er steht.`
	},
	header: {
		help: "Tastenkürzel",
		exportDashboard: "Exportieren",
		exportTitle: "Dieses Dashboard als Datei herunterladen",
		exportAs: "Exportieren als",
		formats: {
			json: "JSON-Datei",
			yaml: "YAML-Datei"
		},
		importDashboard: "Importieren",
		importTitle: "Die Elemente durch die einer Dashboard-Datei ersetzen",
		dashboards: "Dashboards",
		name: "Dashboard-Name",
		view: "Dashboard-Ansicht",
		design: "Entwurf",
		code: "Code",
		setDraft: "Als Entwurf markieren",
		setReady: "Als fertig markieren",
		sendToDevice: "An Gerät senden",
		sendingToDevice: "Wird gesendet…",
		save: "Speichern",
		saving: "Wird gespeichert…"
	},
	library: {
		containers: "Container",
		container: "Container",
		containerHint: "Enthält andere Elemente und bewegt sie gemeinsam.",
		sections: {
			text: "Text",
			shapes: "Formen",
			media: "Symbole & Medien",
			data: "Daten",
			debug: "Werkzeuge"
		},
		collapseSection: (e) => `Einklappen ${e}`,
		expandSection: (e) => `Ausklappen ${e}`,
		title: "Bibliothek",
		heading: "Elemente",
		expand: "Elementkatalog ausklappen",
		collapse: "Elementkatalog einklappen",
		search: "Widgets und Primitive durchsuchen",
		searchPlaceholder: "Elemente durchsuchen…",
		widgets: "Widgets",
		primitives: "Primitive",
		noWidgets: "Keine passenden Widgets",
		reloadWidgets: "Widgets neu laden",
		userWidget: "eigenes",
		widgetErrors: (e) => `${e} ${e === 1 ? "Widget-Paket konnte" : "Widget-Pakete konnten"} nicht geladen werden`,
		widgetsReloaded: (e, t) => t === 0 ? `Widgets neu geladen — ${e} geladen` : `Widgets neu geladen — ${e} geladen, ${t} fehlgeschlagen`,
		reloadFailed: "Die Widgets konnten nicht neu geladen werden",
		noMatches: "Keine passenden Elemente",
		entryHint: (e) => `${e} Zum Hinzufügen klicken oder ziehen.`
	},
	structure: {
		root: (e) => `Stammebene (${e} ${e === 1 ? "Widget" : "Widgets"})`,
		rootName: "Stammebene",
		breadcrumb: "Gruppe in Bearbeitung",
		exit: "Verlassen",
		container: "Container",
		group: "Gruppe",
		groupBadge: "Gruppe",
		search: "Ebenen suchen",
		searchPlaceholder: "Ebenen suchen …",
		rename: "Elementname",
		collapseRow: (e) => `${e} einklappen`,
		expandRow: (e) => `${e} ausklappen`,
		title: "Struktur",
		heading: "Elemente",
		collapse: "Inspektor einklappen",
		empty: "Ziehe Widgets oder Primitive auf die Fläche.",
		widget: "Widget",
		reorderTitle: "Ebene neu anordnen",
		reorder: (e) => `${e} neu anordnen`
	},
	inspector: {
		background: "Hintergrund",
		backgroundEnabled: "Hintergrund",
		backgroundFill: "Füllung",
		backgroundOutline: "Umriss",
		backgroundWidth: "Umrissbreite",
		backgroundRadius: "Eckenradius",
		kindContainer: "Container",
		kindGroup: "Gruppe",
		groupedChip: "Gruppiert",
		selectedElements: (e) => `${e} Elemente`,
		selectionHint: "Gemeinsam verschieben, ausblenden, sperren oder löschen. Gruppieren Sie sie, damit sie ein Element bleiben.",
		boundingBox: "Begrenzungsrahmen",
		advanced: "Erweitert",
		reset: "zurücksetzen",
		resetTitle: (e) => `${e} auf Standard zurücksetzen`,
		changed: "Vom Standard abweichend",
		alignInParent: "Im Elternelement ausrichten",
		expand: "Inspektor ausklappen",
		rail: "Ebenen",
		resize: "Breite des Inspektors ändern",
		dashboard: "Dashboard",
		dashboardHint: "Einstellungen des Arbeitsbereichs",
		workingAreaHelp: "Der Rand legt den sicheren Bearbeitungsbereich fest. Das Einrasten richtet Bewegen und Skalieren an ganzen Pixeln aus.",
		layout: "Layout",
		widgetSettings: "Widget-Einstellungen",
		dataSources: "Datenquellen",
		widgetMissing: (e) => `Das Widget ${e} ist nicht installiert. Es behält seine Einstellungen und wird wieder gezeichnet, sobald das Paket zurückkehrt.`,
		appearance: "Darstellung",
		diagnostics: "Render-Diagnose",
		locked: "Position ist gesperrt",
		unlock: "Entsperren",
		unlockElement: "Elementposition entsperren",
		kindWidget: "Widget",
		kindPrimitive: "ODL-Primitiv",
		subtitle: (e, t) => `${e} · ${t ? "Position gesperrt" : "bearbeitbar"}`,
		metrics: {
			queue: "Warteschlange",
			data: "Daten",
			compile: "Kompilieren",
			render: "Rendern",
			encode: "Kodieren",
			total: "Gesamt"
		}
	},
	expression: {
		scalingLocked: (e) => `Die Gruppe kann nicht skaliert werden: Position oder Größe von ${e} wird von einem Ausdruck bestimmt`,
		toggleLabel: (e) => `Ausdruck für ${e}`,
		toggleTooltip: "Ausdruck (oder { eingeben)",
		visibleLabel: "Sichtbarkeit",
		alwaysVisible: "Immer sichtbar",
		positionLocked: (e) => `Die Position wird von einem Ausdruck bestimmt (${e})`,
		cornerFields: "Ecken bearbeiten",
		derivedFields: "Position und Größe bearbeiten"
	},
	canvas: {
		menuLabel: "Canvas-Aktionen",
		enterGroupHint: "Enter / Doppelklick zum Bearbeiten",
		rendering: "Wird gerendert…",
		previewAlt: "Vom Backend gerenderte Display-Vorschau",
		hidden: "Ausgeblendet",
		layers: (e) => `${e} ${e === 1 ? "Ebene" : "Ebenen"}`,
		padding: (e) => `Rand ${e}px`,
		snap: (e) => `Einrasten ${e}px`,
		arrangeLabel: "Auswahl anordnen",
		alignToSelection: "An der Auswahl ausrichten",
		alignToParent: "Am Container oder Arbeitsbereich ausrichten",
		grid: "Raster",
		gridTitle: "Punkte des Einrastrasters zeigen",
		pan: "Verschieben",
		panTitle: "Verschieben: Mausrad bewegt die Ansicht, Strg + Mausrad zoomt. Aus: Mausrad zoomt.",
		addPoint: (e, t) => `Punkt zu ${e} nach Punkt ${t} hinzufügen`,
		pointHandle: (e, t) => `Punkt ${t} von ${e} verschieben`,
		rotateHandle: (e) => `${e} drehen`,
		resizeHandle: (e, t) => `${e} von ${t} skalieren`,
		sides: {
			nw: "Nordwesten",
			n: "Norden",
			ne: "Nordosten",
			e: "Osten",
			se: "Südosten",
			s: "Süden",
			sw: "Südwesten",
			w: "Westen"
		}
	},
	zoom: {
		out: "Verkleinern",
		in: "Vergrößern",
		reset: "Zurücksetzen",
		fit: "Einpassen"
	},
	code: {
		eyebrow: "Erzeugte Ausgabe",
		title: "Erzeugtes ODL-YAML",
		description: "Schreibgeschützte Ausgabe, erzeugt aus dem aktuellen Dashboard.",
		copyLabel: "Erzeugtes ODL-YAML kopieren",
		yaml: "Erzeugtes ODL-YAML",
		copy: {
			idle: "YAML kopieren",
			copied: "Kopiert",
			failed: "Kopieren fehlgeschlagen"
		},
		status: {
			copied: "YAML in die Zwischenablage kopiert",
			failed: "Kein Zugriff auf die Zwischenablage"
		}
	},
	fields: {
		anchor: "Anker",
		name: "Dashboard-Name",
		rotation: "Drehung",
		resolution: "Auflösung",
		width: "Breite",
		height: "Höhe",
		palette: "Palette",
		background: "Hintergrund",
		advanced: "Erweiterte Display-Optionen",
		padding: "Äußerer Rand",
		mediaAsDesigned: "Bild der Media Source wie im Editor",
		mediaAsDesignedHelp: (e) => e === 0 ? "Das Bild der Media Source ist in beiden Fällen gleich: Dieses Dashboard ist nicht gedreht." : [
			"Das Bild der Media Source behält die Ausrichtung aus dem Editor,",
			"passend für eine Vorschau oder eine Karte. Es ist nicht für das Display gedreht;",
			`um es mit opendisplay.upload_image zu zeigen, setze rotation auf ${e}.`,
			"Ausgeschaltet wird das Bild für das Display gedreht.",
			"Was der Editor an ein Gerät sendet, ist immer für dieses gedreht."
		].join(" "),
		snapSize: "Rasterschritt",
		innerPadding: "Innerer Rand"
	},
	customDisplay: {
		manufacturer: "Eigenes",
		name: "Eigenes Display"
	},
	rotations: {
		0: "0°",
		90: "90°",
		180: "180°",
		270: "270°"
	},
	anchors: {
		lt: "Oben links",
		mt: "Oben Mitte",
		rt: "Oben rechts",
		lm: "Mitte links",
		mm: "Mitte",
		rm: "Mitte rechts",
		lb: "Unten links",
		mb: "Unten Mitte",
		rb: "Unten rechts"
	},
	iconPicker: {
		noMatch: "Keine Symbole gefunden",
		search: "Symbole suchen…",
		none: "Keine Symbole gefunden",
		add: "Symbol hinzufügen",
		remove: "Symbol entfernen",
		left: "Nach links",
		right: "Nach rechts",
		empty: "Kein Symbol"
	},
	pointsField: {
		x: "X",
		y: "Y",
		add: "Punkt hinzufügen",
		remove: (e) => `Punkt ${e} entfernen`
	},
	fontField: {
		choose: "Schriftart wählen",
		loading: "Schriftarten werden geladen …",
		missing: (e) => `${e} (nicht installiert)`
	},
	settings: {
		title: "Einstellungen",
		subtitle: "Schriftarten, Widgets und ein Blick auf Ihre Dashboards",
		open: "Einstellungen öffnen",
		back: "Zurück zu den Dashboards",
		sections: "Bereiche der Einstellungen",
		tabs: {
			overview: "Übersicht",
			fonts: "Schriftarten",
			widgets: "Widgets"
		},
		soon: "Demnächst",
		about: {
			overview: "Ein Blick auf das, was Sie bisher gebaut haben.",
			fonts: "Schriftarten bestimmen, wie jeder Text gezeichnet wird. Installieren Sie eine Schriftart einmal und wählen Sie sie dann im Feld Schriftart eines Elements oder Widgets.",
			widgets: "Widgets lesen Ihre Entitäten, Kalender und Vorhersagen und zeichnen sie für Sie. Pakete im Widget-Ordner erscheinen hier."
		},
		abilities: {
			install: "Installieren",
			preview: "Vorschau",
			remove: "Entfernen",
			reload: "Neu laden",
			add: "Pakete hinzufügen",
			switch: "Ein- und ausschalten"
		},
		overview: {
			dashboards: "Dashboards",
			elements: "Platzierte Elemente",
			widgetsInstalled: "Installierte Widgets",
			fontsInstalled: "Installierte Schriftarten",
			mostUsed: "Widgets in Ihren Dashboards",
			noneUsed: "Noch kein Widget liegt auf einem Dashboard."
		},
		fonts: {
			install: "Schriftart installieren",
			installing: "Wird installiert …",
			dropHint: "Dateien .ttf oder .otf hier ablegen",
			limit: (e) => `Bis zu ${e} je Datei`,
			bundled: "Gehört zu OpenDisplay",
			unused: "Nicht verwendet",
			usedIn: (e) => `In ${e} ${e === 1 ? "Dashboard" : "Dashboards"} verwendet`,
			noPreview: "Keine Vorschau",
			list: "Installierte Schriftarten",
			remove: (e) => `${e} entfernen`,
			removeTitle: (e) => `${e} entfernen?`,
			removeUnusedBody: "Die Schriftdatei wird gelöscht. Sie können sie jederzeit erneut installieren.",
			removeUsedBody: (e, t) => `Sie wird in ${e} ${e === 1 ? "Dashboard" : "Dashboards"} verwendet: ${t}. Deren Text wird mit der Standardschrift gezeichnet, bis Sie sie erneut installieren.`,
			removeAction: "Schriftart entfernen",
			eyebrow: "Schriftarten",
			installFailed: "Die Schriftart konnte nicht installiert werden",
			removeFailed: "Die Schriftart konnte nicht entfernt werden",
			loadFailed: "Die Schriftarten konnten nicht geladen werden",
			notFontFile: (e) => `${e} ist keine .ttf- oder .otf-Datei`,
			errors: {
				invalid_font: "Diese Datei ist keine Schriftart, die der Renderer lesen kann",
				unsupported_type: "Nur .ttf- und .otf-Dateien können installiert werden",
				invalid_size: "Eine Schriftdatei darf nicht leer und nicht größer als 2 MB sein",
				invalid_name: "Dieser Dateiname kann für eine Schriftart nicht verwendet werden",
				font_exists: "Eine Schriftart mit diesem Namen ist bereits installiert",
				reserved_name: "Dieser Name gehört zu einer Schriftart von OpenDisplay",
				font_in_use: "Dashboards verwenden diese Schriftart noch",
				bundled_font: "Eine Schriftart von OpenDisplay kann nicht entfernt werden",
				not_found: "Diese Schriftart ist nicht installiert"
			}
		},
		widgets: {
			upload: "Paket hinzufügen",
			noPreview: "Noch kein Bild",
			reload: "Widgets neu laden",
			builtin: "Eingebaut",
			custom: "Eigenes",
			version: (e) => `Version ${e}`,
			defaultSize: "Standardgröße",
			errors: "Pakete, die nicht geladen wurden",
			list: "Installierte Widgets"
		}
	},
	shortcuts: {
		eyebrow: "Hilfe",
		title: "Tastenkürzel",
		open: "Tastenkürzel",
		groups: {
			edit: "Bearbeiten",
			arrange: "Anordnen",
			group: "Gruppen",
			view: "Ansicht",
			history: "Verlauf"
		}
	},
	dashboardStatus: {
		draft: "Entwurf",
		ready: "Bereit"
	},
	rangesField: {
		from: "Ab",
		color: "Farbe",
		add: "Bereich hinzufügen",
		remove: (e) => `Bereich ${e} entfernen`,
		hint: "Jeder Bereich dauert bis zum Beginn des nächsten. Der erste beginnt beim niedrigsten Wert."
	},
	seriesField: {
		entity: "Entität",
		settings: "Linieneinstellungen",
		add: "Reihe hinzufügen",
		remove: (e) => `Reihe ${e} entfernen`
	},
	importDialog: {
		eyebrow: "Import",
		heading: "Dashboard importieren",
		replaces: "Der Import ersetzt die Elemente dieses Dashboards. Er übernimmt auch die Sprache, wenn die Datei eine hat. Name, Status und Anzeigeeinstellungen bleiben.",
		replacesBasic: "Der Import ersetzt das Raster und alle Widgets dieses Dashboards. Er übernimmt auch die Sprache, wenn die Datei eine hat. Name, Status und Anzeigeeinstellungen bleiben.",
		gridLost: {
			title: "Das Raster lässt sich nicht wiederherstellen",
			help: "Die Datei stammt aus einer älteren Version von Studio, die das Raster eines einfachen Dashboards nicht gespeichert hat. Der Import erstellt ein erweitertes Dashboard, in dem jedes Widget an seinem Platz ist."
		},
		missingWidgets: {
			title: "Nicht installierte Widgets",
			help: "Sie bleiben im Dashboard und zeigen einen Platzhalter, bis du sie installierst."
		},
		missingFonts: {
			title: "Nicht installierte Schriften",
			help: "Text in diesen Schriften wird in einer anderen Schrift gezeichnet, bis du sie in den Einstellungen hinzufügst."
		},
		entities: {
			heading: "Wähle deine Entitäten",
			nothingToChoose: "Prüfe die Entitäten",
			help: "Die Datei enthält die Entitäten der Person, die sie erstellt hat. Wähle stattdessen deine. Ein leeres Feld behält die Entität der Datei, und du kannst sie später ändern.",
			slotsHelp: "Das braucht das Dashboard aus deinem Zuhause. Was du leer lässt, bleibt leer, und du kannst es später ausfüllen.",
			yours: "Deine Entität",
			missing: "Diese Entität gibt es in deinem Home Assistant nicht.",
			exists: (e) => `Diese hast du auch: ${e}`,
			usedBy: (e) => `Verwendet von: ${e}`,
			upTo: (e) => `Du kannst bis zu ${e} auswählen.`,
			nothingFits: "Du hast keine Entität, die zu allem passt, was diese verwendet. Es bleibt, wie es ist.",
			templatesTitle: "Vorlagen",
			templatesHelp: "Auch diese Vorlagen verwenden Entitäten. Wählst du oben eine andere, wird sie auch hier ersetzt.",
			inTemplate: (e) => `Entitäten darin: ${e}`,
			unclear: "Prüfe diese Vorlage nach dem Import selbst. Sie verwendet vielleicht Entitäten, Geräte oder Bereiche so, dass Studio sie nicht ändern kann. Dieser Teil bleibt unverändert.",
			unknownFilter: "Studio kennt einen der Filter nicht, die sagen, was hier passt, und kann dir daher nichts anbieten. Es bleibt, wie es ist. Prüfe es nach dem Import selbst.",
			unclearWidgets: (e) => `Prüfe diese Widgets nach dem Import selbst. Sie verwenden etwas anderes aus einem Zuhause, etwa ein Gerät oder einen Bereich, und behalten, was in der Datei steht: ${e}`,
			tooMany: "Es sind zu viele Entitäten oder Vorlagen, um dich nach jeder zu fragen. Das Dashboard wird mit den Entitäten der Datei importiert. Prüfe es nach dem Import selbst.",
			notInstalled: (e) => `Diese Widgets sind nicht installiert, daher weiß Studio nicht, welche Entitäten sie verwenden. Sie behalten, was in der Datei steht: ${e}`,
			next: "Weiter",
			back: "Zurück",
			skip: "Überspringen"
		},
		webAddresses: {
			title: "Bilder aus dem Internet",
			help: "Das Dashboard kann diese Adressen jedes Mal laden, wenn es gezeichnet wird. Ihre Server sehen das und auch die Internetadresse deines Zuhauses. Zu jeder steht der Server, der Studio an einen anderen weiterleiten kann. Lass jede Adresse weg, der du nicht vertraust. Vor dem Import wird nichts geladen.",
			usedBy: (e) => `Verwendet von: ${e}`,
			template: "Das ist eine Vorlage. Sie kann Werte aus deinem Home Assistant an den Server senden.",
			shortened: (e) => `Der Text ist noch ${e} Zeichen länger.`,
			leaveOut: "Weglassen:",
			serverUnknown: "Server nicht bekannt",
			otherServerUnknown: "Vielleicht ein weiterer Server, nicht bekannt",
			leaveAllOut: "Alle weglassen",
			keepAll: "Alle behalten",
			imagesLeftOut: (e) => `Diese Bilder fehlen dann im Dashboard: ${e}`,
			optionsLeftOut: (e) => `Diese Widgets bleiben, ohne die Einstellung mit der Adresse: ${e}`
		},
		adjusted: "Die Datei wurde für eine größere Anzeige erstellt, daher wurden einige Elemente verkleinert oder näher gerückt. Verschiebe sie nach dem Import, wohin du möchtest.",
		colorsTitle: "Die Datei wurde für andere Farben erstellt",
		colorsHelp: "Wähle für jede Farbe der Datei eine Farbe dieses Dashboards. Gemeinsame Farben bleiben.",
		confirm: "Importieren"
	},
	imagePicker: {
		address: "Adresse oder Pfad",
		media: "Aus Medien wählen",
		entity: "Kamera- oder Bild-Entität",
		hint: "Eine Datei des Medienbrowsers (lokale Medien, Image upload und andere Quellen, die eine Datei auf diesem Server sind), eine Kamera- oder Bild-Entität oder eine Webadresse. Streams und Online-Dienste lassen sich nicht zeichnen.",
		unsupported: "Keine Webadresse, Kamera- oder Bild-Entität, keine Medienquelle und keine Datei aus /local oder /media.",
		empty: "Kein Bild"
	},
	colors: {
		clear: "Farbe entfernen",
		none: "Keine",
		accent: "Akzent",
		gray: (e) => `Grau ${e}`,
		names: {
			black: "Schwarz",
			white: "Weiß",
			red: "Rot",
			yellow: "Gelb",
			blue: "Blau",
			green: "Grün",
			orange: "Orange"
		}
	},
	palettes: {
		bw: "Schwarz / Weiß",
		bwr: "Schwarz / Weiß / Rot",
		bwy: "Schwarz / Weiß / Gelb",
		bwry: "Schwarz / Weiß / Rot / Gelb",
		spectra6: "Spectra 6 · Schwarz / Weiß / Rot / Gelb / Blau / Grün",
		seven_color: "Sieben Farben · Spectra 6 und Orange",
		grayscale4: "Graustufen · 4 Stufen",
		grayscale16: "Graustufen · 16 Stufen"
	},
	basic: {
		modeTitle: "Editor",
		basic: "Einfach",
		basicHint: "Ein Raster aus Bereichen, in jedem ein Widget.",
		advanced: "Erweitert",
		advancedHint: "Jedes Element frei platzieren.",
		badgeBasic: "Einfach",
		badgeAdvanced: "Erweitert",
		stepsLabel: "Schritte des Editors",
		stepLayout: "Layout",
		stepWidgets: "Widgets",
		widgetsHeading: "Widgets",
		layoutTitle: "Layout",
		layoutHeading: "Bereiche",
		readyMadeHeading: "Fertige Layouts",
		readyMade: {
			"one-region": "Ein Bereich",
			"two-columns": "Zwei Spalten",
			"two-rows": "Zwei Zeilen",
			"three-columns": "Drei Spalten",
			"three-rows": "Drei Zeilen",
			"two-by-two": "Zwei mal zwei",
			"large-top": "Groß oben",
			"large-bottom": "Groß unten",
			"large-left": "Groß links",
			"large-right": "Groß rechts"
		},
		leftOutTitle: (e) => e === 1 ? "Ein Widget passt nicht" : `${e} Widgets passen nicht`,
		leftOutBody: (e) => e === 1 ? "Das neue Layout hat zu wenige Bereiche. Dieses Widget wird entfernt. Mit „Rückgängig“ kannst du es wiederherstellen." : "Das neue Layout hat zu wenige Bereiche. Diese Widgets werden entfernt. Mit „Rückgängig“ kannst du sie wiederherstellen.",
		changeLayout: "Layout ändern",
		gridHeading: "Raster",
		columns: "Spalten",
		rows: "Zeilen",
		gap: "Abstand",
		regionsHeading: "Bereiche",
		regionsHint: "Klicke eine Zelle und dann eine zweite, um die Zellen dazwischen zu einem Bereich zu verbinden. Klicke einen Bereich doppelt an, um ihn zu entfernen.",
		joinStarted: "Klicke eine zweite Zelle, um den Bereich abzuschließen.",
		joinInvalid: "Das würde einen Bereich zerschneiden.",
		cancelJoin: "Abbrechen",
		regionCount: (e) => `${e} ${e === 1 ? "Bereich" : "Bereiche"}`,
		cell: (e, t) => `Zelle in Zeile ${e} und Spalte ${t}`,
		regionSize: (e, t) => `Bereich ${e}×${t}`,
		region: (e) => `Bereich ${e}`,
		emptyRegion: "Leerer Bereich",
		emptyRegionHint: "Wähle ein Widget aus der Liste.",
		noEmptyRegion: "Jeder Bereich enthält schon ein Widget.",
		layoutStepHint: "Zeichne zuerst die Bereiche und fülle sie dann im Tab Widgets.",
		widgetsStepHint: "Ziehe ein Widget in einen Bereich oder klicke es an, um den gewählten Bereich zu füllen."
	}
}, o = (e, t, n, r) => {
	if (e === 1) return t;
	let i = e % 10, a = e % 100;
	return i >= 2 && i <= 4 && (a < 12 || a > 14) ? n : r;
}, s = {
	common: {
		increase: "Zwiększ",
		decrease: "Zmniejsz",
		cancel: "Anuluj",
		close: "Zamknij",
		auto: "Auto"
	},
	commands: {
		group: "Zgrupuj",
		ungroup: "Rozgrupuj",
		enterGroup: "Wejdź do grupy",
		exitGroup: "Wyjdź z grupy",
		deselect: "Odznacz",
		copy: "Kopiuj",
		cut: "Wytnij",
		paste: "Wklej",
		pasteHere: "Wklej tutaj",
		duplicate: "Duplikuj",
		rename: "Zmień nazwę",
		save: "Zapisz dashboard",
		toggleCode: "Przełącz między projektem a kodem",
		zoomIn: "Powiększ",
		zoomOut: "Pomniejsz",
		zoomReset: "Resetuj powiększenie",
		showShortcuts: "Skróty klawiszowe",
		nudge: {
			left: "Przesuń w lewo",
			right: "Przesuń w prawo",
			up: "Przesuń w górę",
			down: "Przesuń w dół"
		},
		undo: "Cofnij",
		redo: "Ponów",
		delete: "Usuń",
		hide: "Ukryj",
		show: "Pokaż",
		lock: "Zablokuj",
		unlock: "Odblokuj",
		bringToFront: "Przenieś na wierzch",
		sendToBack: "Przenieś pod spód",
		moveUp: "Przenieś wyżej",
		moveDown: "Przenieś niżej",
		align: {
			left: "Wyrównaj do lewej",
			center: "Wyśrodkuj w poziomie",
			right: "Wyrównaj do prawej",
			top: "Wyrównaj do góry",
			middle: "Wyśrodkuj w pionie",
			bottom: "Wyrównaj do dołu"
		},
		distribute: {
			horizontal: "Rozmieść równo w poziomie",
			vertical: "Rozmieść równo w pionie"
		}
	},
	app: {
		deleteElementsTitle: (e) => `Usunąć ${e} ${o(e, "element", "elementy", "elementów")}?`,
		deleteContainerBody: "To usuwa kontener i wszystko, co w nim jest. Możesz to cofnąć przyciskiem Cofnij.",
		exportFailed: "Nie udało się wyeksportować dashboardu",
		importFailed: "Nie udało się odczytać pliku",
		fileTooLarge: (e) => `Plik jest za duży. Plik dashboardu może mieć najwyżej ${e}.`,
		contentTooLarge: (e) => `Plik zawiera za dużo danych. Dashboard w pliku może mieć najwyżej ${e}.`,
		fileTooDeep: "Plik jest zbyt głęboko zagnieżdżony, aby był dashboardem",
		notAJsonFile: "To nie jest plik JSON",
		notAYamlFile: "To nie jest plik YAML",
		numberNotFinite: "Plik zawiera liczbę, która jest za duża lub nie jest liczbą",
		fileIsBasic: "Plik zawiera dashboard podstawowy, a ten jest zaawansowany. Użyj przycisku Importuj na liście dashboardów, aby utworzyć z niego nowy dashboard.",
		fileIsAdvanced: "Plik zawiera dashboard zaawansowany, a ten jest podstawowy. Użyj przycisku Importuj na liście dashboardów, aby utworzyć z niego nowy dashboard.",
		fileHasNoMode: "Plik pochodzi ze starszej wersji Studio i nie podaje, dla którego edytora jest, więc nie może zastąpić dashboardu podstawowego. Użyj przycisku Importuj na liście dashboardów, aby utworzyć z niego nowy dashboard zaawansowany.",
		fileLostGrid: "Plik pochodzi ze starszej wersji Studio, która nie zapisywała siatki dashboardu podstawowego. Użyj przycisku Importuj na liście dashboardów, aby utworzyć z niego nowy dashboard zaawansowany.",
		addressStays: "Widżet sam z siebie używa adresu internetowego, więc nie można go pominąć. Zaimportuj plik jeszcze raz i zostaw ten adres albo anuluj.",
		entityDoesNotFit: "Wybrana encja nie pasuje do wszystkiego, co jej używa. Nic nie zaimportowano. Zaimportuj plik jeszcze raz i wybierz inną.",
		entityNotHere: "Wybranej encji nie ma już w Home Assistant. Nic nie zaimportowano. Zaimportuj plik jeszcze raz.",
		choiceNotInFile: "Wybór nie pasuje do pliku. Zaimportuj go jeszcze raz.",
		tooManyAddresses: (e) => `Plik ma więcej różnych adresów internetowych niż ${e}. Nikt nie sprawdzi aż tylu, więc nie można go zaimportować.`,
		imported: (e) => `Zaimportowano elementy: ${e}`,
		loading: "Ładowanie OpenDisplay Studio…",
		loadFailed: "Nie udało się załadować OpenDisplay Studio",
		createFailed: "Nie udało się utworzyć dashboardu",
		sentToDevice: "Wysłano na urządzenie",
		sendFailed: "Nie udało się wysłać dashboardu na urządzenie",
		saveFailed: "Nie udało się zapisać dashboardu",
		dashboardChanged: "Ten dashboard został zmieniony lub usunięty w innym miejscu. Odśwież stronę, aby zobaczyć aktualny stan.",
		newerLoaded: "Ten dashboard zapisano w międzyczasie w innym miejscu, więc Twojej zmiany nie zapisano. Widzisz teraz najnowszą wersję. Sprawdź ją i wprowadź zmianę jeszcze raz.",
		newerIsBroken: "Ten dashboard zapisano w międzyczasie w innym miejscu, więc Twojej zmiany nie zapisano. Najnowszej wersji nie można tu otworzyć. Wybierz ją, aby zobaczyć, co możesz zrobić.",
		deleteFailed: "Nie udało się usunąć dashboardu",
		renameFailed: "Nie udało się zmienić nazwy dashboardu",
		duplicateFailed: "Nie udało się zduplikować dashboardu",
		settingsFailed: "Nie udało się zaktualizować ustawień dashboardu",
		previewFailed: "Nie udało się wyrenderować podglądu",
		renameEmpty: "Nazwa dashboardu nie może być pusta",
		discardChanges: "Odrzucić niezapisane zmiany w dashboardzie?",
		unsupportedPrimitive: (e) => `Nieobsługiwany typ prymitywu: ${e || "(pusty)"}`,
		confirmRemoval: "Potwierdź usunięcie",
		deleteElementTitle: (e) => `Usunąć ${e}?`,
		deleteElementBody: "Element zostanie usunięty z dashboardu. Możesz go przywrócić przyciskiem Cofnij.",
		deleteElement: "Usuń element"
	},
	conflict: {
		eyebrow: "Nie zapisano",
		newerTitle: "Istnieje nowsza wersja",
		newerBody: (e) => `Ten dashboard zapisano w innym miejscu po tym, jak go otwarto${e && ` (${e})`}. Co zrobić z Twoimi zmianami?`,
		brokenBody: (e, t) => `Ten dashboard zapisano w innym miejscu po tym, jak go otwarto${e && ` (${e})`}. Nowszej wersji nie można tu otworzyć: ${t}`,
		deletedTitle: "Ten dashboard został usunięty",
		deletedBody: "Usunięto go w innym miejscu po tym, jak go otwarto. Twoja wersja jest teraz tylko w tym oknie.",
		open: "Otwórz nowszą wersję",
		openHelp: "Twoje niezapisane zmiany zostaną utracone.",
		copy: "Zapisz moją wersję jako kopię",
		copyHelp: "Obie wersje zostaną zachowane. Dalej pracujesz w kopii.",
		copyDeletedHelp: "Z Twojej wersji powstanie nowy dashboard.",
		overwrite: "Zastąp nowszą wersję",
		overwriteHelp: "To, co zapisano w innym miejscu, pozostanie we wcześniejszych wersjach.",
		keepEditing: "Edytuj dalej",
		changedAgain: "Dashboard znów zapisano w innym miejscu, więc niczego nie zastąpiono.",
		savedAsCopy: (e) => `Zapisano jako „${e}”`
	},
	versions: {
		title: "Wcześniejsze wersje",
		hint: "Studio przechowuje 10 ostatnich zapisanych wersji. Powrót zapisuje się jako nowa wersja, więc nic nie przepada. Obrazy pokazują dane z tej chwili, a nie z tamtego czasu.",
		current: (e) => `Używaną wersję zapisano ${e}.`,
		list: "Wcześniejsze wersje, od najnowszej",
		empty: "Nie ma jeszcze wcześniejszych wersji. Studio zachowuje jedną za każdym razem, gdy zapisujesz zmianę.",
		loading: "Wczytywanie wersji…",
		loadFailed: "Nie udało się wczytać wcześniejszych wersji",
		unreadable: "Nie można odczytać wcześniejszych wersji. Samego dashboardu to nie dotyczy.",
		drawing: "Rysowanie…",
		picture: (e) => `Obraz wersji z ${e}`,
		noPicture: "Brak obrazu",
		noTime: "Czas nieznany",
		broken: "Nie można już jej użyć:",
		restore: "Wróć do tej wersji",
		restoreLabel: (e) => `Wróć do tej wersji, zapisanej ${e}`,
		restored: (e) => `Dashboard jest znów taki, jak zapisano go ${e}. Poprzednia wersja jest na górze listy.`,
		restoreFailed: "Nie udało się wrócić do tej wersji",
		changedMeanwhile: "Dashboard zapisano w międzyczasie w innym miejscu, więc nic nie zmieniono. Widzisz teraz najnowszą listę. Wybierz jeszcze raz.",
		discardChanges: "Ten dashboard jest otwarty i ma niezapisane zmiany. Zostaną utracone, jeśli wrócisz do wcześniejszej wersji. Czy mimo to wrócić?",
		close: "Zamknij"
	},
	gallery: {
		title: "Dashboardy",
		count: (e) => `${e} ${o(e, "dashboard", "dashboardy", "dashboardów")}`,
		newDashboard: "Nowy dashboard",
		importDashboard: "Importuj",
		importTitle: "Utwórz nowy dashboard z pliku dashboardu",
		settings: "Ustawienia",
		addDashboard: "Dodaj dashboard",
		filters: "Filtry dashboardów",
		search: "Szukaj dashboardów",
		searchPlaceholder: "Szukaj dashboardów…",
		sort: "Sortuj",
		sortDashboards: "Sortuj dashboardy",
		sortUpdated: "Ostatnio zmieniane",
		sortName: "Nazwa A–Z",
		savedDashboards: "Zapisane dashboardy",
		noResults: "Nie znaleziono dashboardów",
		noResultsHint: "Spróbuj innego wyszukiwania.",
		updated: (e) => `Zmieniono ${e}`,
		open: (e) => `Otwórz dashboard ${e}`,
		actionsFor: (e) => `Akcje dashboardu ${e}`,
		menuFor: (e) => `Akcje dla ${e}`,
		renameField: (e) => `Zmień nazwę dashboardu ${e}`,
		menu: {
			rename: "Zmień nazwę",
			duplicate: "Duplikuj",
			settings: "Ustawienia wyświetlacza",
			versions: "Wcześniejsze wersje",
			delete: "Usuń"
		},
		broken: {
			status: "Uszkodzony",
			count: (e) => `${e} ${o(e, "uszkodzony", "uszkodzone", "uszkodzonych")}`,
			unnamed: "Dashboard bez nazwy",
			open: (e) => `Co jest nie tak z ${e}`,
			hint: "Nie można otworzyć. Wybierz, aby zobaczyć, co możesz zrobić.",
			title: "Nie można otworzyć tego dashboardu",
			kept: "Nie pasuje już do Twoich widgetów albo do tej wersji OpenDisplay Studio. Nic nie przepadło: jest zapisany dokładnie tak, jak go zostawiono, ale nie można go wyświetlić, edytować ani wysłać.",
			reason: "Co nie pasuje:",
			recover: "Jeśli widget został zaktualizowany lub podmieniony, przywróć jego wcześniejszą wersję. Następnie w Ustawieniach otwórz Widgety i wybierz „Przeładuj widgety”. Dashboard wróci sam.",
			versions: "Możesz też wrócić do wcześniejszej wersji, która nadal działa:",
			copy: "Możesz też zapisać dokładną kopię jako kopię zapasową lub do prośby o pomoc albo usunąć dashboard. Import nie odczyta tej kopii.",
			export: "Eksportuj dokładną kopię"
		},
		deleteTitle: "Usunąć dashboard?",
		deleteBody: "oraz wszystkie jego elementy zostaną trwale usunięte.",
		deleteWarning: "Wcześniejsze wersje też zostaną usunięte. Tej operacji nie można cofnąć.",
		deleteAction: "Usuń dashboard",
		deleting: "Usuwanie…",
		settingsTitle: "Ustawienia wyświetlacza",
		settingsSave: "Zapisz zmiany",
		saving: "Zapisywanie…"
	},
	newDashboard: {
		title: "Nowy dashboard",
		subtitle: "Utwórz własne płótno OpenDisplay",
		startFrom: "Zacznij od",
		sources: "Źródło dashboardu",
		fromDevice: "Z urządzenia",
		fromDeviceHint: "Rozmiar i kolory",
		preset: "Gotowy wyświetlacz",
		presetHint: "Wybierz znany wyświetlacz",
		customSize: "Własny rozmiar",
		customSizeHint: "Ustaw rozmiar i kolory",
		device: "Urządzenie",
		display: "Wyświetlacz",
		loadingDevices: "Szukanie urządzeń OpenDisplay…",
		noDevices: "Nie znaleziono urządzeń OpenDisplay. Skonfiguruj integrację OpenDisplay albo zacznij od gotowego wyświetlacza.",
		deviceDetails: "Rozmiar i kolory dashboardu",
		colors: "Kolory",
		create: "Utwórz dashboard",
		previewLabel: "Podgląd wyświetlacza",
		turnLeft: "Obróć o 90° w lewo",
		turnRight: "Obróć o 90° w prawo",
		creating: "Tworzenie…"
	},
	yamlFile: {
		invalid: (e) => `Plik nie jest poprawnym plikiem YAML. Sprawdź wiersz ${e}.`,
		otherVersion: "Plik nie jest przeznaczony dla YAML 1.2, czyli wersji, którą odczytuje Studio",
		severalDocuments: "Plik zawiera więcej niż jeden dokument YAML. W pliku może być tylko jeden dashboard.",
		tooManyValues: "Plik zawiera zbyt wiele wartości, aby był dashboardem",
		templateWithoutQuotes: (e) => `Wiersz ${e} ma szablon bez cudzysłowu. Umieść tekst z {{ }} lub {% %} w cudzysłowie.`,
		repeatedKey: (e) => `Wiersz ${e} powtarza nazwę, która jest już użyta w tym samym miejscu`,
		keyIsNotText: (e) => `Wiersz ${e} ma nazwę, która nie jest tekstem. Umieść ją w cudzysłowie.`,
		tag: (e) => `Wiersz ${e} ma znacznik YAML (!), którego nie można użyć w pliku dashboardu`,
		reference: (e) => `Wiersz ${e} ma odwołanie YAML (*). Wpisz to, co ono oznacza.`
	},
	header: {
		help: "Skróty klawiszowe",
		exportDashboard: "Eksportuj",
		exportTitle: "Pobierz ten dashboard jako plik",
		exportAs: "Eksportuj jako",
		formats: {
			json: "Plik JSON",
			yaml: "Plik YAML"
		},
		importDashboard: "Importuj",
		importTitle: "Zastąp elementy elementami z pliku dashboardu",
		dashboards: "Dashboardy",
		name: "Nazwa dashboardu",
		view: "Widok dashboardu",
		design: "Projekt",
		code: "Kod",
		setDraft: "Ustaw jako szkic",
		setReady: "Ustaw jako gotowy",
		sendToDevice: "Wyślij na urządzenie",
		sendingToDevice: "Wysyłanie…",
		save: "Zapisz",
		saving: "Zapisywanie…"
	},
	library: {
		containers: "Kontenery",
		container: "Kontener",
		containerHint: "Zawiera inne elementy i przesuwa je razem.",
		sections: {
			text: "Tekst",
			shapes: "Kształty",
			media: "Ikony i media",
			data: "Dane",
			debug: "Narzędzia"
		},
		collapseSection: (e) => `Zwiń ${e}`,
		expandSection: (e) => `Rozwiń ${e}`,
		title: "Biblioteka",
		heading: "Elementy",
		expand: "Rozwiń katalog elementów",
		collapse: "Zwiń katalog elementów",
		search: "Szukaj widżetów i prymitywów",
		searchPlaceholder: "Szukaj elementów…",
		widgets: "Widżety",
		primitives: "Prymitywy",
		noWidgets: "Brak pasujących widżetów",
		reloadWidgets: "Przeładuj widżety",
		userWidget: "własny",
		widgetErrors: (e) => `Nie udało się załadować ${e} ${o(e, "pakietu", "pakietów", "pakietów")} widżetów`,
		widgetsReloaded: (e, t) => t === 0 ? `Widżety przeładowane — załadowano: ${e}` : `Widżety przeładowane — załadowano: ${e}, błędy: ${t}`,
		reloadFailed: "Nie udało się przeładować widżetów",
		noMatches: "Brak pasujących elementów",
		entryHint: (e) => `${e} Kliknij lub przeciągnij, aby dodać.`
	},
	structure: {
		root: (e) => `Główny poziom (${e} ${o(e, "widget", "widgety", "widgetów")})`,
		rootName: "Główny poziom",
		breadcrumb: "Edytowana grupa",
		exit: "Wyjdź",
		container: "Kontener",
		group: "Grupa",
		groupBadge: "Grupa",
		search: "Szukaj warstw",
		searchPlaceholder: "Szukaj warstw…",
		rename: "Nazwa elementu",
		collapseRow: (e) => `Zwiń ${e}`,
		expandRow: (e) => `Rozwiń ${e}`,
		title: "Struktura",
		heading: "Elementy",
		collapse: "Zwiń inspektor",
		empty: "Przeciągnij widżety lub prymitywy na płótno.",
		widget: "Widżet",
		reorderTitle: "Zmień kolejność warstwy",
		reorder: (e) => `Zmień kolejność: ${e}`
	},
	inspector: {
		background: "Tło",
		backgroundEnabled: "Tło",
		backgroundFill: "Wypełnienie",
		backgroundOutline: "Obrys",
		backgroundWidth: "Grubość obrysu",
		backgroundRadius: "Promień zaokrąglenia",
		kindContainer: "Kontener",
		kindGroup: "Grupa",
		groupedChip: "Zgrupowany",
		selectedElements: (e) => `${e} ${o(e, "element", "elementy", "elementów")}`,
		selectionHint: "Przesuwaj, ukrywaj, blokuj lub usuwaj je razem. Zgrupuj je, żeby zostały jednym elementem.",
		boundingBox: "Ramka obejmująca",
		advanced: "Zaawansowane",
		reset: "przywróć",
		resetTitle: (e) => `Przywróć domyślne: ${e}`,
		changed: "Zmienione względem domyślnych",
		alignInParent: "Wyrównaj w rodzicu",
		expand: "Rozwiń inspektor",
		rail: "Warstwy",
		resize: "Zmień szerokość inspektora",
		dashboard: "Dashboard",
		dashboardHint: "Ustawienia obszaru roboczego",
		workingAreaHelp: "Margines wyznacza bezpieczny obszar edycji. Przyciąganie wyrównuje ruch i zmianę rozmiaru do pełnych pikseli.",
		layout: "Układ",
		widgetSettings: "Ustawienia widżetu",
		dataSources: "Źródła danych",
		widgetMissing: (e) => `Widżet ${e} nie jest zainstalowany. Zachowuje ustawienia i zostanie narysowany, gdy pakiet wróci.`,
		appearance: "Wygląd",
		diagnostics: "Diagnostyka renderowania",
		locked: "Pozycja jest zablokowana",
		unlock: "Odblokuj",
		unlockElement: "Odblokuj pozycję elementu",
		kindWidget: "Widżet",
		kindPrimitive: "Prymityw ODL",
		subtitle: (e, t) => `${e} · ${t ? "pozycja zablokowana" : "edytowalny"}`,
		metrics: {
			queue: "Kolejka",
			data: "Dane",
			compile: "Kompilacja",
			render: "Renderowanie",
			encode: "Kodowanie",
			total: "Razem"
		}
	},
	expression: {
		scalingLocked: (e) => `Nie można zmienić rozmiaru grupy: pozycja lub rozmiar elementu ${e} zależy od wyrażenia`,
		toggleLabel: (e) => `Wyrażenie dla pola: ${e}`,
		toggleTooltip: "Wyrażenie (lub wpisz {)",
		visibleLabel: "Widoczność",
		alwaysVisible: "Zawsze widoczny",
		positionLocked: (e) => `Pozycję wyznacza wyrażenie (${e})`,
		cornerFields: "Edytuj rogi",
		derivedFields: "Edytuj pozycję i rozmiar"
	},
	canvas: {
		menuLabel: "Akcje płótna",
		enterGroupHint: "Enter / dwuklik, aby edytować",
		rendering: "Renderowanie…",
		previewAlt: "Podgląd wyświetlacza wyrenderowany przez backend",
		hidden: "Ukryty",
		layers: (e) => `${e} ${o(e, "warstwa", "warstwy", "warstw")}`,
		padding: (e) => `Margines ${e}px`,
		snap: (e) => `Przyciąganie ${e}px`,
		arrangeLabel: "Układ zaznaczenia",
		alignToSelection: "Wyrównuj do zaznaczenia",
		alignToParent: "Wyrównuj do kontenera lub obszaru roboczego",
		grid: "Siatka",
		gridTitle: "Pokaż punkty siatki przyciągania",
		pan: "Przesuwanie",
		panTitle: "Przesuwanie: kółko przesuwa widok, Ctrl + kółko zmienia powiększenie. Wyłączone: kółko zmienia powiększenie.",
		addPoint: (e, t) => `Dodaj punkt: ${e}, po punkcie ${t}`,
		pointHandle: (e, t) => `Przesuń punkt ${t}: ${e}`,
		rotateHandle: (e) => `Obróć: ${e}`,
		resizeHandle: (e, t) => `Zmień rozmiar: ${e}, od strony ${t}`,
		sides: {
			nw: "północno-zachodniej",
			n: "północnej",
			ne: "północno-wschodniej",
			e: "wschodniej",
			se: "południowo-wschodniej",
			s: "południowej",
			sw: "południowo-zachodniej",
			w: "zachodniej"
		}
	},
	zoom: {
		out: "Pomniejsz",
		in: "Powiększ",
		reset: "Resetuj",
		fit: "Dopasuj"
	},
	code: {
		eyebrow: "Wygenerowany wynik",
		title: "Wygenerowany YAML ODL",
		description: "Wynik tylko do odczytu, wygenerowany z bieżącego dashboardu.",
		copyLabel: "Kopiuj wygenerowany YAML ODL",
		yaml: "Wygenerowany YAML ODL",
		copy: {
			idle: "Kopiuj YAML",
			copied: "Skopiowano",
			failed: "Nie udało się skopiować"
		},
		status: {
			copied: "YAML skopiowany do schowka",
			failed: "Brak dostępu do schowka"
		}
	},
	fields: {
		anchor: "Kotwica",
		name: "Nazwa dashboardu",
		rotation: "Obrót",
		resolution: "Rozdzielczość",
		width: "Szerokość",
		height: "Wysokość",
		palette: "Paleta",
		background: "Tło",
		advanced: "Zaawansowane ustawienia wyświetlacza",
		padding: "Margines zewnętrzny",
		mediaAsDesigned: "Obraz Media Source tak jak w edytorze",
		mediaAsDesignedHelp: (e) => e === 0 ? "Obraz Media Source jest taki sam w obu przypadkach: ten dashboard nie jest obrócony." : [
			"Obraz Media Source zachowuje orientację z edytora, co dobrze nadaje się",
			"do podglądu albo karty. Nie jest obrócony dla wyświetlacza, więc aby pokazać go",
			`przez opendisplay.upload_image, ustaw rotation na ${e}.`,
			"Gdy wyłączone, obraz jest obrócony dla wyświetlacza.",
			"To, co edytor wysyła na urządzenie, jest zawsze obrócone dla niego."
		].join(" "),
		snapSize: "Krok przyciągania",
		innerPadding: "Margines wewnętrzny"
	},
	customDisplay: {
		manufacturer: "Własny",
		name: "Własny wyświetlacz"
	},
	rotations: {
		0: "0°",
		90: "90°",
		180: "180°",
		270: "270°"
	},
	anchors: {
		lt: "Lewy górny",
		mt: "Górny środek",
		rt: "Prawy górny",
		lm: "Lewy środek",
		mm: "Środek",
		rm: "Prawy środek",
		lb: "Lewy dolny",
		mb: "Dolny środek",
		rb: "Prawy dolny"
	},
	iconPicker: {
		noMatch: "Nie znaleziono ikon",
		search: "Szukaj ikon…",
		none: "Nie znaleziono ikon",
		add: "Dodaj ikonę",
		remove: "Usuń ikonę",
		left: "Przesuń w lewo",
		right: "Przesuń w prawo",
		empty: "Brak ikony"
	},
	pointsField: {
		x: "X",
		y: "Y",
		add: "Dodaj punkt",
		remove: (e) => `Usuń punkt ${e}`
	},
	fontField: {
		choose: "Wybierz czcionkę",
		loading: "Wczytuję czcionki…",
		missing: (e) => `${e} (nie zainstalowana)`
	},
	settings: {
		title: "Ustawienia",
		subtitle: "Czcionki, widgety i przegląd Twoich dashboardów",
		open: "Otwórz ustawienia",
		back: "Wróć do dashboardów",
		sections: "Sekcje ustawień",
		tabs: {
			overview: "Przegląd",
			fonts: "Czcionki",
			widgets: "Widgety"
		},
		soon: "Wkrótce",
		about: {
			overview: "Rzut oka na to, co już zbudowano.",
			fonts: "Czcionki decydują, jak rysowany jest każdy tekst. Zainstaluj czcionkę raz, a potem wybierz ją w polu Czcionka dowolnego elementu lub widgetu.",
			widgets: "Widgety czytają Twoje encje, kalendarze i prognozy i rysują je za Ciebie. Paczki z folderu widgetów pojawiają się tutaj."
		},
		abilities: {
			install: "Instalowanie",
			preview: "Podgląd",
			remove: "Usuwanie",
			reload: "Przeładowanie",
			add: "Dodawanie paczek",
			switch: "Włączanie i wyłączanie"
		},
		overview: {
			dashboards: "Dashboardy",
			elements: "Elementy na dashboardach",
			widgetsInstalled: "Zainstalowane widgety",
			fontsInstalled: "Zainstalowane czcionki",
			mostUsed: "Widgety na Twoich dashboardach",
			noneUsed: "Żaden widget nie jest jeszcze na dashboardzie."
		},
		fonts: {
			install: "Zainstaluj czcionkę",
			installing: "Instaluję…",
			dropHint: "Upuść tu pliki .ttf lub .otf",
			limit: (e) => `Do ${e} każdy`,
			bundled: "Dołączona do OpenDisplay",
			unused: "Nieużywana",
			usedIn: (e) => `Używana w ${e} ${e === 1 ? "dashboardzie" : "dashboardach"}`,
			noPreview: "Brak podglądu",
			list: "Zainstalowane czcionki",
			remove: (e) => `Usuń ${e}`,
			removeTitle: (e) => `Usunąć ${e}?`,
			removeUnusedBody: "Plik czcionki zostanie usunięty. Możesz ją zainstalować ponownie w każdej chwili.",
			removeUsedBody: (e, t) => `Używa jej ${e} ${e === 1 ? "dashboard" : "dashboardów"}: ${t}. Ich tekst będzie rysowany czcionką domyślną, dopóki jej nie zainstalujesz ponownie.`,
			removeAction: "Usuń czcionkę",
			eyebrow: "Czcionki",
			installFailed: "Nie udało się zainstalować czcionki",
			removeFailed: "Nie udało się usunąć czcionki",
			loadFailed: "Nie udało się wczytać czcionek",
			notFontFile: (e) => `${e} nie jest plikiem .ttf ani .otf`,
			errors: {
				invalid_font: "Ten plik nie jest czcionką, którą renderer potrafi odczytać",
				unsupported_type: "Można zainstalować tylko pliki .ttf i .otf",
				invalid_size: "Plik czcionki nie może być pusty ani większy niż 2 MB",
				invalid_name: "Ta nazwa pliku nie nadaje się na czcionkę",
				font_exists: "Czcionka o tej nazwie jest już zainstalowana",
				reserved_name: "Ta nazwa należy do czcionki dołączonej do OpenDisplay",
				font_in_use: "Dashboardy nadal używają tej czcionki",
				bundled_font: "Czcionki dołączonej do OpenDisplay nie można usunąć",
				not_found: "Tej czcionki nie ma"
			}
		},
		widgets: {
			upload: "Dodaj paczkę",
			noPreview: "Jeszcze bez obrazka",
			reload: "Przeładuj widgety",
			builtin: "Wbudowany",
			custom: "Twój",
			version: (e) => `Wersja ${e}`,
			defaultSize: "Domyślny rozmiar",
			errors: "Paczki, które się nie wczytały",
			list: "Zainstalowane widgety"
		}
	},
	shortcuts: {
		eyebrow: "Pomoc",
		title: "Skróty klawiszowe",
		open: "Skróty klawiszowe",
		groups: {
			edit: "Edycja",
			arrange: "Układanie",
			group: "Grupy",
			view: "Widok",
			history: "Historia"
		}
	},
	dashboardStatus: {
		draft: "Szkic",
		ready: "Gotowy"
	},
	rangesField: {
		from: "Od",
		color: "Kolor",
		add: "Dodaj zakres",
		remove: (e) => `Usuń zakres ${e}`,
		hint: "Każdy zakres trwa do początku następnego. Pierwszy zaczyna się od najniższej wartości."
	},
	seriesField: {
		entity: "Encja",
		settings: "Ustawienia linii",
		add: "Dodaj serię",
		remove: (e) => `Usuń serię ${e}`
	},
	importDialog: {
		eyebrow: "Import",
		heading: "Importuj dashboard",
		replaces: "Import zastępuje elementy tego dashboardu. Przejmuje też język, jeśli plik go podaje. Nazwa, status i ustawienia wyświetlacza zostają.",
		replacesBasic: "Import zastępuje siatkę i wszystkie widżety tego dashboardu. Przejmuje też język, jeśli plik go podaje. Nazwa, status i ustawienia wyświetlacza zostają.",
		gridLost: {
			title: "Siatki nie da się odtworzyć",
			help: "Plik pochodzi ze starszej wersji Studio, która nie zapisywała siatki dashboardu podstawowego. Import utworzy dashboard zaawansowany, w którym każdy widżet jest na swoim miejscu."
		},
		missingWidgets: {
			title: "Niezainstalowane widżety",
			help: "Zostają w dashboardzie i pokazują symbol zastępczy, dopóki ich nie zainstalujesz."
		},
		missingFonts: {
			title: "Niezainstalowane czcionki",
			help: "Tekst w tych czcionkach jest rysowany inną czcionką, dopóki nie dodasz ich w ustawieniach."
		},
		entities: {
			heading: "Wybierz swoje encje",
			nothingToChoose: "Sprawdź encje",
			help: "Plik ma encje osoby, która go utworzyła. Wybierz zamiast nich swoje. Puste pole zostawia encję z pliku i możesz ją zmienić później.",
			slotsHelp: "Tego dashboard potrzebuje z Twojego domu. To, co zostawisz puste, pozostanie puste i możesz to uzupełnić później.",
			yours: "Twoja encja",
			missing: "Tej encji nie ma w Twoim Home Assistant.",
			exists: (e) => `Też ją masz: ${e}`,
			usedBy: (e) => `Używają jej: ${e}`,
			upTo: (e) => `Najwięcej możesz wybrać: ${e}.`,
			nothingFits: "Nie masz encji, która pasuje do wszystkiego, co jej używa. Nic się tu nie zmieni.",
			templatesTitle: "Szablony",
			templatesHelp: "Te szablony też używają encji. Jeśli wybierzesz wyżej inną, zostanie zamieniona także tutaj.",
			inTemplate: (e) => `Encje w szablonie: ${e}`,
			unclear: "Sprawdź ten szablon po imporcie. Może używać encji, urządzeń lub obszarów w sposób, którego Studio nie umie zmienić, więc ta część się nie zmieni.",
			unknownFilter: "Studio nie zna jednego z filtrów, które mówią, co tu pasuje, więc nie może nic zaproponować. Nic się tu nie zmieni. Sprawdź to po imporcie.",
			unclearWidgets: (e) => `Sprawdź te widżety po imporcie. Używają czegoś innego z domu, na przykład urządzenia lub obszaru, i zachowają to, co jest w pliku: ${e}`,
			tooMany: "Encji lub szablonów jest za dużo, żeby pytać o każdy z nich. Dashboard zostanie zaimportowany z encjami z pliku. Sprawdź go po imporcie.",
			notInstalled: (e) => `Te widżety nie są zainstalowane, więc Studio nie wie, jakich encji używają. Zachowają to, co jest w pliku: ${e}`,
			next: "Dalej",
			back: "Wstecz",
			skip: "Pomiń"
		},
		webAddresses: {
			title: "Obrazy z internetu",
			help: "Dashboard może wczytywać te adresy za każdym razem, gdy jest rysowany. Ich serwery to widzą, razem z adresem internetowym Twojego domu. Przy każdym jest jego serwer, który może skierować Studio do innego. Pomiń każdy adres, któremu nie ufasz. Przed importem nic nie jest wczytywane.",
			usedBy: (e) => `Używają go: ${e}`,
			template: "To jest szablon. Może wysłać wartości z Twojego Home Assistanta do serwera.",
			shortened: (e) => `Tekst jest dłuższy. Dalszych znaków: ${e}`,
			leaveOut: "Pomiń:",
			serverUnknown: "Serwer nieznany",
			otherServerUnknown: "Może też inny serwer, nieznany",
			leaveAllOut: "Pomiń wszystkie",
			keepAll: "Zostaw wszystkie",
			imagesLeftOut: (e) => `Te obrazy znikną z dashboardu: ${e}`,
			optionsLeftOut: (e) => `Te widżety zostaną, ale bez ustawienia z tym adresem: ${e}`
		},
		adjusted: "Plik powstał dla większego wyświetlacza, więc część elementów zmniejszono lub przysunięto. Po imporcie przesuń je, gdzie chcesz.",
		colorsTitle: "Plik powstał dla innego zestawu kolorów",
		colorsHelp: "Wybierz kolor tego dashboardu dla każdego koloru z pliku. Kolory wspólne zostają bez zmian.",
		confirm: "Importuj"
	},
	imagePicker: {
		address: "Adres lub ścieżka",
		media: "Wybierz z multimediów",
		entity: "Encja kamery lub obrazu",
		hint: "Plik z przeglądarki multimediów (multimedia lokalne, Image upload i inne źródła będące plikiem na tym serwerze), encja kamery lub obrazu albo adres internetowy. Strumieni i usług online nie można narysować.",
		unsupported: "To nie adres internetowy, encja kamery lub obrazu, źródło multimediów ani plik z /local lub /media.",
		empty: "Brak obrazu"
	},
	colors: {
		clear: "Wyczyść kolor",
		none: "Brak",
		accent: "Akcent",
		gray: (e) => `Szary ${e}`,
		names: {
			black: "Czarny",
			white: "Biały",
			red: "Czerwony",
			yellow: "Żółty",
			blue: "Niebieski",
			green: "Zielony",
			orange: "Pomarańczowy"
		}
	},
	palettes: {
		bw: "Czarny / biały",
		bwr: "Czarny / biały / czerwony",
		bwy: "Czarny / biały / żółty",
		bwry: "Czarny / biały / czerwony / żółty",
		spectra6: "Spectra 6 · czarny / biały / czerwony / żółty / niebieski / zielony",
		seven_color: "Siedem kolorów · Spectra 6 i pomarańczowy",
		grayscale4: "Skala szarości · 4 poziomy",
		grayscale16: "Skala szarości · 16 poziomów"
	},
	basic: {
		modeTitle: "Edytor",
		basic: "Podstawowy",
		basicHint: "Siatka regionów, w każdym widżet.",
		advanced: "Zaawansowany",
		advancedHint: "Każdy element ustawiasz swobodnie.",
		badgeBasic: "Podstawowy",
		badgeAdvanced: "Zaawansowany",
		stepsLabel: "Kroki edytora",
		stepLayout: "Układ",
		stepWidgets: "Widżety",
		widgetsHeading: "Widżety",
		layoutTitle: "Układ",
		layoutHeading: "Regiony",
		readyMadeHeading: "Gotowe układy",
		readyMade: {
			"one-region": "Jeden region",
			"two-columns": "Dwie kolumny",
			"two-rows": "Dwa wiersze",
			"three-columns": "Trzy kolumny",
			"three-rows": "Trzy wiersze",
			"two-by-two": "Dwa na dwa",
			"large-top": "Duży u góry",
			"large-bottom": "Duży na dole",
			"large-left": "Duży po lewej",
			"large-right": "Duży po prawej"
		},
		leftOutTitle: (e) => `${e} ${o(e, "widżet się nie mieści", "widżety się nie mieszczą", "widżetów się nie mieści")}`,
		leftOutBody: (e) => e === 1 ? "Nowy układ ma za mało regionów. Ten widżet zostanie usunięty. Możesz go przywrócić poleceniem Cofnij." : "Nowy układ ma za mało regionów. Te widżety zostaną usunięte. Możesz je przywrócić poleceniem Cofnij.",
		changeLayout: "Zmień układ",
		gridHeading: "Siatka",
		columns: "Kolumny",
		rows: "Wiersze",
		gap: "Odstęp",
		regionsHeading: "Regiony",
		regionsHint: "Kliknij jedną komórkę, potem drugą, aby połączyć komórki między nimi w region. Kliknij region dwukrotnie, aby go usunąć.",
		joinStarted: "Kliknij drugą komórkę, aby zakończyć region.",
		joinInvalid: "To przecięłoby region na pół.",
		cancelJoin: "Anuluj",
		regionCount: (e) => `${e} ${o(e, "region", "regiony", "regionów")}`,
		cell: (e, t) => `Komórka w wierszu ${e} i kolumnie ${t}`,
		regionSize: (e, t) => `region ${e}×${t}`,
		region: (e) => `Region ${e}`,
		emptyRegion: "Pusty region",
		emptyRegionHint: "Wybierz widżet z listy.",
		noEmptyRegion: "Każdy region ma już widżet.",
		layoutStepHint: "Najpierw narysuj regiony, potem wypełnij je na karcie Widżety.",
		widgetsStepHint: "Przeciągnij widżet do regionu albo kliknij go, aby wypełnić zaznaczony region."
	}
}, c = "en", l = {
	de: a,
	pl: s
}, u = (e) => typeof e == "object" && !!e, d = (e, t) => {
	for (let [n, r] of Object.entries(t)) {
		let t = e[n];
		u(r) && u(t) ? d(t, r) : e[n] = r;
	}
}, f = (e) => Object.fromEntries(Object.entries(e).map(([e, t]) => [e, u(t) ? f(t) : t])), p = f(i), m = (e) => e.split("-", 1)[0]?.toLowerCase() || c, h = (e) => {
	d(i, p);
	let t = l[m(e)];
	t && d(i, t);
}, g = (e) => e.kind === "widget" ? e.widget.type : e.kind === "container" ? "container" : e.primitive.type, _ = (e, t) => {
	let n = new Set(e.map((e) => e.name)), r = e.filter((e) => g(e) === t).length + 1;
	for (; n.has(`${t}_${r}`);) r += 1;
	return `${t}_${r}`;
}, v = () => Math.floor(Math.random() * 256), y = () => {
	let e = globalThis.crypto;
	if (typeof e?.randomUUID == "function") return e.randomUUID();
	let t = /* @__PURE__ */ new Uint8Array(16);
	typeof e?.getRandomValues == "function" ? e.getRandomValues(t) : t.forEach((e, n) => {
		t[n] = v();
	}), t[6] = t[6] & 15 | 64, t[8] = t[8] & 63 | 128;
	let n = [...t].map((e) => e.toString(16).padStart(2, "0"));
	return `${n.slice(0, 4).join("")}-${n.slice(4, 6).join("")}-${n.slice(6, 8).join("")}-${n.slice(8, 10).join("")}-${n.slice(10).join("")}`;
}, b = (e, t, n) => Math.max(t, Math.min(n, e)), x = (e, t, n = 0) => n + Math.round((e - n) / t) * t, S = [
	"nw",
	"n",
	"ne",
	"e",
	"se",
	"s",
	"sw",
	"w"
], ee = (e) => e.includes("e") || e.includes("w"), te = (e) => e.includes("n") || e.includes("s"), ne = (e, t, n, r) => r ? x(e, t, n) : Math.round(e), re = (e) => {
	if (e.startHandle) return e.originalEnd - e.areaStart;
	if (e.endHandle) return e.areaEnd - e.originalStart;
	let t = Math.min(e.originalCenter - e.areaStart, e.areaEnd - e.originalCenter);
	return Math.max(1, t * 2);
}, ie = (e, t, n, r, i) => e ? n + r - i : t ? n : n + (r - i) / 2, ae = ({ bounds: e, handle: t, deltaX: n, deltaY: r, minimumWidth: i, minimumHeight: a, area: o, snapOrigin: s = o, maximumSize: c, preserveAspect: l, snapSize: u, snapEnabled: d }) => {
	let f = c?.width ?? Infinity, p = c?.height ?? Infinity, m = o.x + o.width, h = o.y + o.height, g = e.x, _ = e.y, v = e.x + e.width, y = e.y + e.height, x = g + e.width / 2, S = _ + e.height / 2, ie = g, ae = _, oe = v, se = y;
	if (t.includes("w") && (ie = ne(g + n, u, s.x, d)), t.includes("e") && (oe = ne(v + n, u, s.x, d)), t.includes("n") && (ae = ne(_ + r, u, s.y, d)), t.includes("s") && (se = ne(y + r, u, s.y, d)), t.includes("w") && (ie = b(ie, Math.max(o.x, v - f), v - i)), t.includes("e") && (oe = b(oe, g + i, Math.min(m, g + f))), t.includes("n") && (ae = b(ae, Math.max(o.y, y - p), y - a)), t.includes("s") && (se = b(se, _ + a, Math.min(h, _ + p))), !l) return {
		x: Math.round(ie),
		y: Math.round(ae),
		width: Math.round(oe - ie),
		height: Math.round(se - ae)
	};
	let ce = e.width / Math.max(1, e.height), le = Math.max(i, oe - ie), ue = Math.max(a, se - ae), de = Math.abs(le - e.width) / Math.max(1, e.width), fe = Math.abs(ue - e.height) / Math.max(1, e.height), pe, me;
	ee(t) && (!te(t) || de >= fe) ? (pe = le, me = pe / ce) : (me = ue, pe = me * ce);
	let he = Math.min(f, re({
		startHandle: t.includes("w"),
		endHandle: t.includes("e"),
		originalStart: g,
		originalEnd: v,
		originalCenter: x,
		areaStart: o.x,
		areaEnd: m
	})), ge = Math.min(p, re({
		startHandle: t.includes("n"),
		endHandle: t.includes("s"),
		originalStart: _,
		originalEnd: y,
		originalCenter: S,
		areaStart: o.y,
		areaEnd: h
	})), _e = Math.max(i / Math.max(1, e.width), a / Math.max(1, e.height)), ve = Math.min(he / Math.max(1, e.width), ge / Math.max(1, e.height)), ye = b(Math.max(pe / Math.max(1, e.width), me / Math.max(1, e.height)), Math.min(_e, ve), ve);
	return pe = Math.max(1, Math.round(e.width * ye)), me = Math.max(1, Math.round(e.height * ye)), ie = t.includes("w") ? v - pe : t.includes("e") ? g : x - pe / 2, ae = t.includes("n") ? y - me : t.includes("s") ? _ : S - me / 2, ie = b(Math.round(ie), o.x, m - pe), ae = b(Math.round(ae), o.y, h - me), {
		x: ie,
		y: ae,
		width: pe,
		height: me
	};
}, oe = (e, t, n, r) => {
	let i = ie(r.includes("w"), r.includes("e"), e.x, e.width, t), a = ie(r.includes("n"), r.includes("s"), e.y, e.height, n);
	return {
		x: Math.round(i),
		y: Math.round(a),
		width: t,
		height: n
	};
}, se = {
	l: 0,
	m: .5,
	r: 1
}, ce = {
	a: 0,
	t: 0,
	m: .5,
	s: .8,
	b: 1,
	d: 1
}, le = (e, t) => {
	let n = e && e.length === 2 ? e : t;
	return {
		x: se[n[0]] ?? 0,
		y: ce[n[1]] ?? 0
	};
}, ue = (e, t, n, r) => ({
	x: Math.round(e - n.width * r.x),
	y: Math.round(t - n.height * r.y),
	width: n.width,
	height: n.height
}), de = (e) => "x_end" in e, fe = 21, pe = "lt", me = "lm", he = "la", ge = .62, _e = 1.25, ve = (e) => [
	"text",
	"multiline",
	"qrcode",
	"debug_grid"
].includes(e.type), ye = (e, t) => {
	let n = e.split("\n"), r = Math.max(...n.map((e) => e.length));
	return {
		width: Math.max(t, Math.round(r * t * ge)),
		height: Math.max(1, Math.round(n.length * t * _e))
	};
}, be = (e, t) => {
	let n = ye(e.value, e.size), r = t ?? {
		width: e.max_width ? Math.min(n.width, e.max_width) : n.width,
		height: n.height
	};
	return ue(e.x, e.y, r, le(e.anchor, pe));
}, xe = (e, t) => {
	let n = e.value.replaceAll("\n", "").split(e.delimiter), r = (n.length - 1) * e.offset_y, i = Math.max(...n.map((e) => e.length)), a = t ?? {
		width: Math.max(e.size, Math.round(i * e.size * ge)),
		height: Math.round(e.size * _e) + r
	}, o = le(e.anchor, me), s = a.height - r;
	return {
		x: Math.round(e.x - a.width * o.x),
		y: Math.round(e.y - s * o.y),
		width: a.width,
		height: a.height
	};
}, Se = (e) => ue(e.x, e.y, {
	width: e.size,
	height: e.size
}, le(e.anchor, he)), Ce = (e) => e.size + (e.spacing ?? Math.floor(e.size / 4)), we = {
	right: {
		x: 1,
		y: 0
	},
	left: {
		x: -1,
		y: 0
	},
	down: {
		x: 0,
		y: 1
	},
	up: {
		x: 0,
		y: -1
	}
}, Te = (e) => {
	let t = we[e.direction], n = Ce(e), r = le(e.anchor, he), i = {
		width: e.size,
		height: e.size
	}, a = ue(e.x, e.y, i, r), o = ue(e.x + t.x * n * (e.icons.length - 1), e.y + t.y * n * (e.icons.length - 1), i, r), s = Math.min(a.x, o.x), c = Math.min(a.y, o.y);
	return {
		x: s,
		y: c,
		width: Math.max(a.x, o.x) + e.size - s,
		height: Math.max(a.y, o.y) + e.size - c
	};
}, Ee = (e) => ({
	x: Math.min(e.x_start, e.x_end),
	y: Math.min(e.y_start, e.y_end),
	width: Math.abs(e.x_end - e.x_start) + 1,
	height: Math.abs(e.y_end - e.y_start) + 1
}), De = (e) => ({
	x: e.x - e.radius,
	y: e.y - e.radius,
	width: e.radius * 2 + 1,
	height: e.radius * 2 + 1
}), Oe = (e) => ({
	x: e.x_start,
	y: e.y_start,
	width: (e.x_repeat - 1) * (e.x_size + e.x_offset) + e.x_size + 1,
	height: (e.y_repeat - 1) * (e.y_size + e.y_offset) + e.y_size + 1
}), ke = (e) => {
	let t = e.points.map(([e]) => e), n = e.points.map(([, e]) => e), r = Math.min(...t), i = Math.min(...n);
	return {
		x: r,
		y: i,
		width: Math.max(...t) - r + 1,
		height: Math.max(...n) - i + 1
	};
}, Ae = (e, t) => {
	let n = t?.width ?? (fe + e.border * 2) * e.boxsize;
	return {
		x: e.x,
		y: e.y,
		width: n,
		height: n
	};
}, je = (e, t) => ({
	...e,
	width: Math.max(1, Math.round(e.width * t)),
	height: Math.max(1, Math.round(e.height * t))
}), Me = (e, t, n) => {
	if ((e.type === "text" || e.type === "multiline") && t.type === e.type) return je(n, t.size / e.size);
	if (e.type === "qrcode" && t.type === "qrcode") {
		let r = (n.width / e.boxsize - 2 * e.border + 2 * t.border) * t.boxsize;
		return {
			...n,
			width: r,
			height: r
		};
	}
	return n;
}, Ne = (e, t) => {
	switch (e.type) {
		case "text": return be(e, t);
		case "multiline": return xe(e, t);
		case "rectangle":
		case "ellipse":
		case "line":
		case "progress_bar":
		case "plot": return Ee(e);
		case "rectangle_pattern": return Oe(e);
		case "polygon": return ke(e);
		case "circle":
		case "arc": return De(e);
		case "icon": return Se(e);
		case "icon_sequence": return Te(e);
		case "qrcode": return Ae(e, t);
		case "dlimg": return {
			x: e.x,
			y: e.y,
			width: e.xsize,
			height: e.ysize
		};
		case "debug_grid": return {
			x: 0,
			y: 0,
			width: t?.width ?? 1,
			height: t?.height ?? 1
		};
	}
}, Pe = (e, t, n) => {
	if (!("anchor" in e) || !("x" in e)) return;
	let r = Ne(e, n);
	e.anchor = t;
	let i = Ne(e, n);
	Fe(e, r.x - i.x, r.y - i.y);
}, Fe = (e, t, n) => {
	if (de(e)) {
		e.x_start += t, e.x_end += t, e.y_start += n, e.y_end += n;
		return;
	}
	switch (e.type) {
		case "rectangle_pattern":
			e.x_start += t, e.y_start += n;
			return;
		case "polygon":
			e.points = e.points.map(([e, r]) => [e + t, r + n]);
			return;
		case "debug_grid": return;
		default: e.x += t, e.y += n;
	}
}, Ie = 6, Le = 256, Re = 8, ze = (e, t) => t ? Math.max(1, Math.round(t.width / e.boxsize)) : 21 + e.border * 2, Be = (e, t, n) => {
	let r = t / e.size, i = Ne(e, n);
	return {
		x: i.x,
		y: i.y,
		width: Math.max(1, Math.round(i.width * r)),
		height: Math.max(1, Math.round(i.height * r))
	};
}, Ve = (e, t) => {
	switch (e.type) {
		case "circle":
		case "arc": return {
			minimumWidth: 3,
			minimumHeight: 3,
			intrinsicAspect: !0
		};
		case "qrcode": {
			let n = ze(e, t);
			return {
				minimumWidth: n,
				minimumHeight: n,
				intrinsicAspect: !0
			};
		}
		case "icon":
		case "icon_sequence": return {
			minimumWidth: Re,
			minimumHeight: Re,
			intrinsicAspect: !0
		};
		case "text":
		case "multiline": {
			let n = Be(e, Ie, t);
			return {
				minimumWidth: n.width,
				minimumHeight: n.height,
				intrinsicAspect: !0
			};
		}
		case "line":
		case "dlimg": return {
			minimumWidth: 1,
			minimumHeight: 1,
			intrinsicAspect: !1
		};
		default: return {
			minimumWidth: 2,
			minimumHeight: 2,
			intrinsicAspect: !1
		};
	}
}, He = (e) => e.type !== "debug_grid", Ue = (e, { requested: t }, n) => {
	let r = t.x + t.width - 1, i = t.y + t.height - 1;
	if (e.type !== "line") {
		e.x_start = t.x, e.y_start = t.y, e.x_end = r, e.y_end = i;
		return;
	}
	let a = e.x_start <= e.x_end, o = e.y_start <= e.y_end;
	e.x_start = a ? t.x : r, e.x_end = a ? r : t.x, e.y_start = o ? t.y : i, e.y_end = o ? i : t.y, e.x_start === e.x_end && e.y_start === e.y_end && (e.x_end = Math.min(n - 1, e.x_start + 1));
}, We = (e, { requested: t, handle: n }) => {
	let r = Math.max(1, Math.floor((Math.min(t.width, t.height) - 1) / 2)), i = r * 2 + 1, a = oe(t, i, i, n);
	e.x = a.x + r, e.y = a.y + r, e.radius = r;
}, Ge = (e, { requested: t, handle: n, measured: r }) => {
	let i = ze(e, r);
	e.boxsize = b(Math.floor(Math.min(t.width, t.height) / i), 1, 16);
	let a = i * e.boxsize, o = oe(t, a, a, n);
	e.x = o.x, e.y = o.y;
}, Ke = (e, t, n) => Fe(e, n.x - t.x, n.y - t.y), qe = (e, { requested: t, before: n, handle: r }) => {
	let i = e.size, a = e.type === "icon" ? Math.min(t.width, t.height) / Math.max(1, i) : t.width / Math.max(1, n.width);
	e.size = b(Math.round(i * a), Re, 256), e.type === "icon_sequence" && e.spacing !== null && (e.spacing = Math.round(e.spacing * e.size / i));
	let o = Ne(e);
	Ke(e, o, oe(t, o.width, o.height, r));
}, Je = (e, { requested: t, before: n, handle: r, measured: i }) => {
	let a = e.size, o = b(Math.round(a * t.width / Math.max(1, n.width)), Ie, Le), s = Be(e, o, i);
	e.size = o, e.type === "multiline" && (e.offset_y = Math.max(1, Math.round(e.offset_y * o / a)));
	let c = Ne(e, s);
	Ke(e, c, oe(t, c.width, c.height, r));
}, Ye = (e, t, n) => Math.max(1, Math.floor((e - 1 - (t - 1) * n) / t)), Xe = (e, { requested: t }) => {
	e.x_start = t.x, e.y_start = t.y, e.x_size = Ye(t.width, e.x_repeat, e.x_offset), e.y_size = Ye(t.height, e.y_repeat, e.y_offset);
}, Ze = (e, { requested: t, before: n }) => {
	let r = (t.width - 1) / Math.max(1, n.width - 1), i = (t.height - 1) / Math.max(1, n.height - 1);
	e.points = e.points.map(([e, a]) => [Math.round(t.x + (e - n.x) * r), Math.round(t.y + (a - n.y) * i)]);
}, Qe = (e, t) => {
	if (de(e)) {
		Ue(e, t, t.displayWidth);
		return;
	}
	switch (e.type) {
		case "circle":
		case "arc":
			We(e, t);
			return;
		case "qrcode":
			Ge(e, t);
			return;
		case "icon":
		case "icon_sequence":
			qe(e, t);
			return;
		case "text":
		case "multiline":
			Je(e, t);
			return;
		case "rectangle_pattern":
			Xe(e, t);
			return;
		case "polygon":
			Ze(e, t);
			return;
		case "dlimg":
			e.x = t.requested.x, e.y = t.requested.y, e.xsize = t.requested.width, e.ysize = t.requested.height;
			return;
		case "debug_grid": return;
	}
}, $e = (e) => 2 * e, et = (e, t, n, r) => e === "display_width" ? r(t.width) : e === "display_height" ? r(t.height) : e === "display_shorter_side" ? r(Math.min(t.width, t.height)) : e ?? n, tt = (e, t, n) => et(e, t, n, $e), nt = (e, t, n) => et(e, t, n, (e) => e), rt = (e, t) => e.default === void 0 ? e.nullable || e.optional ? null : 0 : e.shape !== "number" || typeof e.default != "number" ? structuredClone(e.default) : b(e.default, nt(e.min, t, -Infinity), nt(e.max, t, Infinity)), it = (e, t, n) => {
	if (!Array.isArray(e)) return;
	let [r] = e, [i, a] = Array.isArray(r) ? r : [0, 0];
	e.forEach((r, o) => {
		Array.isArray(r) && (e[o] = [t + r[0] - i, n + r[1] - a]);
	});
}, at = (e, t, n) => {
	let { x: r, y: i, displayWidth: a, displayHeight: o } = n;
	switch (e.geometry) {
		case "canvas": return;
		case "pattern":
			t.x_start = r, t.y_start = i;
			return;
		case "points":
			it(t.points, r, i);
			return;
		case "box":
		case "line": {
			let n = e.extent ?? {
				x: 0,
				y: 0
			};
			t.x_start = r, t.y_start = i, t.x_end = Math.min(a - 1, r + n.x), t.y_end = Math.min(o - 1, i + n.y);
			return;
		}
		default: t.x = r, t.y = i;
	}
}, ot = (e, t) => {
	if (!e) return;
	let n = {
		width: t.displayWidth,
		height: t.displayHeight
	}, r = { type: e.type };
	for (let t of e.fields) r[t.key] = rt(t, n);
	return at(e, r, t), r;
}, st = (e) => Math.sqrt(e.sx * e.sy), ct = (e, t, n) => Math.max(n, Math.round(e * t)), lt = (e, t) => {
	let n = t.definitions.find((t) => t.type === e.primitive.type), r = { ...e.primitive };
	for (let e of n?.fields ?? []) {
		let n = r[e.key];
		if (e.shape === "points" && Array.isArray(n)) {
			r[e.key] = n.map(([e, n]) => [Math.round(e * t.sx), Math.round(n * t.sy)]);
			continue;
		}
		if (typeof n == "number") {
			if (e.shape === "coordinate") {
				r[e.key] = Math.round(n * (e.axis === "x" ? t.sx : t.sy));
				continue;
			}
			if (e.shape === "number" && e.unit === "px") {
				let i = e.min === 0 && n === 0 ? 0 : 1, a = tt(e.max, t.display, Infinity);
				r[e.key] = b(ct(n, st(t), i), i, a);
			}
		}
	}
	Object.assign(e.primitive, r), ut(e);
}, ut = (e) => {
	let t = e.primitive;
	if (de(t)) {
		if (t.type === "line") {
			t.x_start === t.x_end && t.y_start === t.y_end && (t.x_end += 1);
			return;
		}
		t.x_end <= t.x_start && (t.x_end = t.x_start + 1), t.y_end <= t.y_start && (t.y_end = t.y_start + 1);
	}
}, dt = (e, t) => {
	e.x = Math.round(e.x * t.sx), e.y = Math.round(e.y * t.sy), e.width = ct(e.width, t.sx, 1), e.height = ct(e.height, t.sy, 1);
}, ft = (e, t) => {
	if (e.kind === "primitive") {
		lt(e, t);
		return;
	}
	if (e.kind === "widget") {
		dt(e.frame, t), e.layout.padding = ct(e.layout.padding, st(t), 0);
		return;
	}
	dt(e, t);
	for (let n of e.children) ft(n, t);
}, pt = (e, t, n, r, i) => {
	let a = {
		sx: t,
		sy: n,
		definitions: r,
		display: i
	};
	for (let t of e.children) ft(t, a);
}, C = (e, t) => e.kind === "widget" ? e.frame : e.kind === "container" ? {
	x: e.x,
	y: e.y,
	width: e.width,
	height: e.height
} : Ne(e.primitive, ve(e.primitive) ? t : void 0), mt = (e) => {
	let t = e.display.padding;
	return {
		x: t,
		y: t,
		width: e.display.width - t * 2,
		height: e.display.height - t * 2
	};
}, ht = (e, t, n) => n ? x(e, t.display.snapSize, t.display.padding) : Math.round(e), w = (e, t, n) => {
	if (e.kind === "widget") {
		e.frame.x += t, e.frame.y += n;
		return;
	}
	if (e.kind === "container") {
		e.x += t, e.y += n;
		return;
	}
	Fe(e.primitive, t, n);
}, gt = (e, t, n) => {
	let r = mt(t), i = C(e, n);
	w(e, b(i.x, r.x, Math.max(r.x, r.x + r.width - i.width)) - i.x, b(i.y, r.y, Math.max(r.y, r.y + r.height - i.height)) - i.y), e.kind === "widget" && (e.frame.width = Math.min(e.frame.width, r.width), e.frame.height = Math.min(e.frame.height, r.height)), e.kind === "container" && (e.width = Math.min(e.width, r.width), e.height = Math.min(e.height, r.height));
}, _t = (e, t, n) => [e - n, e + t], vt = (e, t) => {
	let n = Math.min(-e.width, t.x), r = Math.min(-e.height, t.y), i = Math.max(2 * e.width, t.x + t.width), a = Math.max(2 * e.height, t.y + t.height);
	return {
		x: n,
		y: r,
		width: i - n,
		height: a - r
	};
}, yt = {
	width: 60,
	height: 48
}, bt = (e, t, n) => e.kind === "widget" ? {
	minimumWidth: t.width,
	minimumHeight: t.height,
	intrinsicAspect: !1
} : e.kind === "container" ? {
	minimumWidth: 8,
	minimumHeight: 8,
	intrinsicAspect: !1
} : Ve(e.primitive, n), xt = {
	n: "ne",
	e: "se",
	s: "se",
	w: "sw"
}, St = (e, t, n, r, i, a, o) => {
	let s = C(e, o.measured), { minimumWidth: c, minimumHeight: l, intrinsicAspect: u } = bt(e, o.minSize ?? yt, o.measured), d = u ? xt[t] ?? t : t, f = ae({
		bounds: s,
		handle: d,
		deltaX: n,
		deltaY: r,
		minimumWidth: c,
		minimumHeight: l,
		area: vt(a.display, s),
		snapOrigin: mt(a),
		maximumSize: {
			width: $e(a.display.width),
			height: $e(a.display.height)
		},
		preserveAspect: i || u,
		snapSize: a.display.snapSize,
		snapEnabled: o.snapEnabled
	});
	if (e.kind === "widget") {
		e.frame = f;
		return;
	}
	if (e.kind === "container") {
		Object.assign(e, {
			x: f.x,
			y: f.y,
			width: f.width,
			height: f.height
		}), e.grouped && pt(e, f.width / Math.max(1, s.width), f.height / Math.max(1, s.height), o.definitions ?? [], a.display);
		return;
	}
	He(e.primitive) && Qe(e.primitive, {
		requested: f,
		before: s,
		handle: d,
		measured: o.measured,
		displayWidth: a.display.width,
		displayHeight: a.display.height
	});
}, Ct = (e, t, n, r, i, a) => {
	let o = structuredClone(e);
	if (o.locked) return o;
	let s = a.offset ?? {
		x: 0,
		y: 0
	};
	return w(o, s.x, s.y), wt(o, t, n, r, i, a), w(o, -s.x, -s.y), o;
}, wt = (e, t, n, r, i, a) => {
	if (t.mode === "resize") {
		St(e, t.handle, n, r, t.shiftKey, i, a);
		return;
	}
	let o = C(e, a.measured), s = mt(i), c = b(ht(o.x + n, i, a.snapEnabled), ..._t(s.x, s.width, o.width)), l = b(ht(o.y + r, i, a.snapEnabled), ..._t(s.y, s.height, o.height));
	w(e, c - o.x, l - o.y);
}, Tt = {
	x: 0,
	y: 0
}, T = (e) => e.kind === "container", Et = (e) => e.kind === "container" && e.grouped, Dt = (e, t, n, r) => {
	for (let [i, a] of e.entries()) {
		if (a.id === t) return {
			item: a,
			parent: n,
			siblings: e,
			index: i,
			offset: r
		};
		if (T(a)) {
			let e = Dt(a.children, t, a, {
				x: r.x + a.x,
				y: r.y + a.y
			});
			if (e) return e;
		}
	}
}, E = (e, t) => Dt(e, t, void 0, Tt), D = (e, t) => E(e, t)?.item, O = (e) => e.flatMap((e) => T(e) ? [e, ...O(e.children)] : [e]), Ot = (e) => O(e).length, kt = (e, t) => {
	let n = [], r = E(e, t)?.parent;
	for (; r;) n.push(r), r = E(e, r.id)?.parent;
	return n;
}, At = (e, t, n) => t === n || kt(e, t).some((e) => e.id === n), jt = (e, t) => ({
	...e,
	x: e.x + t.x,
	y: e.y + t.y
}), Mt = (e, t, n) => t >= e.x && t < e.x + e.width && n >= e.y && n < e.y + e.height, Nt = (e, t) => e.x < t.x + t.width && t.x < e.x + e.width && e.y < t.y + t.height && t.y < e.y + e.height, Pt = (e, t, n, r, i) => {
	let a = E(e.items, t);
	if (!a || n !== void 0 && At(e.items, n, t)) return;
	a.siblings.splice(a.index, 1);
	let o = n === void 0 ? void 0 : E(e.items, n), s = o && T(o.item) ? o.item : void 0, c = o && s ? {
		x: o.offset.x + s.x,
		y: o.offset.y + s.y
	} : Tt, l = s ? s.children : e.items;
	r(a.item, a.offset.x - c.x, a.offset.y - c.y), l.splice(i ?? l.length, 0, a.item);
}, Ft = (e, t) => {
	let n = E(e.items, t);
	n && n.siblings.splice(n.index, 1);
}, It = (e, t) => {
	let n = t.map((t) => E(e, t));
	return n.length === 0 || n.some((e) => !e) || new Set(n.map((e) => e?.parent?.id)).size !== 1 ? !1 : { parentId: n[0]?.parent?.id };
}, Lt = (e, t) => {
	let n = new Set(t);
	return O(e).filter((e) => n.has(e.id)).map((e) => e.id);
}, Rt = (e, t, n) => {
	let r = [...kt(e, t)].reverse(), i = n ? /* @__PURE__ */ new Set([n, ...kt(e, n).map((e) => e.id)]) : /* @__PURE__ */ new Set();
	return r.find((e) => e.grouped && !i.has(e.id))?.id ?? t;
}, zt = (e, t, n, r, i) => {
	if (t === n || At(e.items, n, t)) return;
	let a = E(e.items, t);
	if (!a || !E(e.items, n)) return;
	a.siblings.splice(a.index, 1);
	let o = E(e.items, n);
	if (!o) return;
	let s = o.offset;
	i(a.item, a.offset.x - s.x, a.offset.y - s.y), o.siblings.splice(r === "before" ? o.index + 1 : o.index, 0, a.item);
}, Bt = (e, t = Tt, n, r = 0) => e.flatMap((e) => {
	let i = {
		item: e,
		offset: t,
		parent: n,
		depth: r
	};
	return T(e) ? [i, ...Bt(e.children, {
		x: t.x + e.x,
		y: t.y + e.y
	}, e, r + 1)] : [i];
}), Vt = (e) => T(e.item) ? {
	x: e.offset.x + e.item.x,
	y: e.offset.y + e.item.y,
	width: e.item.width,
	height: e.item.height
} : void 0, Ht = (e, t, n, r, i) => {
	let a = new Set(i ? [i, ...kt(e, i).map((e) => e.id)] : []), o = Bt(e).filter((i) => {
		let o = Vt(i);
		return !o || !T(i.item) || i.item.hidden || i.item.locked || i.item.grouped && !a.has(i.item.id) || r.some((t) => At(e, i.item.id, t)) ? !1 : Mt(o, t, n);
	}), s = o[o.length - 1]?.item;
	return s && T(s) ? s : void 0;
}, Ut = (e, t) => {
	let n = E(e.items, t.id);
	n && (n.siblings[n.index] = t);
}, Wt = (e, t) => e.filter((e) => t.has(e.id)), Gt = (e, t) => new Set(t.flatMap((t) => {
	let n = E(e.items, t)?.siblings;
	return n ? [n] : [];
})), Kt = (e, t) => {
	let n = new Set(t), r = Gt(e, t);
	for (let e of r) Jt(e, n, "end");
}, qt = (e, t) => {
	let n = new Set(t), r = Gt(e, t);
	for (let e of r) Jt(e, n, "start");
}, Jt = (e, t, n) => {
	let r = Wt(e, t), i = e.filter((e) => !t.has(e.id));
	e.splice(0, e.length, ...n === "end" ? [...i, ...r] : [...r, ...i]);
}, Yt = (e, t, n) => {
	let r = new Set(t), i = Gt(e, t);
	for (let e of i) {
		let t = n === "up" ? e.map((t, n) => e.length - 1 - n) : e.map((e, t) => t);
		for (let i of t) {
			let t = e[i], a = e[i + (n === "up" ? 1 : -1)];
			t && a && r.has(t.id) && !r.has(a.id) && (e[i] = a, e[i + (n === "up" ? 1 : -1)] = t);
		}
	}
}, Xt = "container", Zt = () => ({
	fill: "white",
	outline: "black",
	width: 1,
	radius: 0
}), Qt = (e, t, n) => ({
	id: y(),
	name: _(O(e.items), Xt),
	kind: "container",
	locked: !1,
	hidden: !1,
	x: Math.round(t - 50),
	y: Math.round(n - 50),
	width: 100,
	height: 100,
	grouped: !1,
	background: Zt(),
	children: []
}), $t = (e) => {
	let t = Math.min(...e.map((e) => e.x)), n = Math.min(...e.map((e) => e.y)), r = Math.max(...e.map((e) => e.x + e.width)), i = Math.max(...e.map((e) => e.y + e.height));
	return {
		x: t,
		y: n,
		width: r - t,
		height: i - n
	};
}, en = (e, t) => {
	if (!It(e.items, t)) return !1;
	let [n] = t, r = n ? E(e.items, n)?.item : void 0;
	return t.length === 1 && r && T(r) ? !r.grouped : t.every((t) => !E(e.items, t)?.item.locked);
}, tn = (e, t) => {
	let n = E(e.items, t)?.item;
	return n !== void 0 && T(n) && n.grouped;
}, nn = (e, t, n = () => void 0) => {
	if (!en(e, t)) return;
	let [r] = t, i = r ? E(e.items, r)?.item : void 0;
	if (t.length === 1 && i && T(i)) return i.savedBackground = i.background, i.grouped = !0, i.background = null, i.id;
	let a = Lt(e.items, t), o = a.flatMap((t) => E(e.items, t)?.item ?? []), s = $t(o.map((e) => C(e, n(e)))), c = E(e.items, a[0] ?? ""), l = E(e.items, a[a.length - 1] ?? "");
	if (!c || !l) return;
	let u = c.siblings, d = l.index - (o.length - 1), f = {
		id: y(),
		name: _(O(e.items), Xt),
		kind: "container",
		locked: !1,
		hidden: !1,
		x: s.x,
		y: s.y,
		width: s.width,
		height: s.height,
		grouped: !0,
		background: null,
		children: o
	};
	for (let e of o) {
		let t = u.indexOf(e);
		u.splice(t, 1), w(e, -s.x, -s.y);
	}
	return u.splice(d, 0, f), f.id;
}, rn = (e, t) => {
	let n = E(e.items, t);
	if (!n || !T(n.item) || !n.item.grouped) return [];
	let r = n.item;
	if (r.savedBackground !== void 0) return r.background = r.savedBackground, r.grouped = !1, delete r.savedBackground, [r.id];
	for (let e of r.children) w(e, r.x, r.y);
	return n.siblings.splice(n.index, 1, ...r.children), r.children.map((e) => e.id);
}, an = w, on = (e, t, n) => {
	let r = n ? E(e.items, n) : void 0;
	if (!r || !T(r.item)) {
		e.items.push(t);
		return;
	}
	an(t, -(r.offset.x + r.item.x), -(r.offset.y + r.item.y)), r.item.children.push(t);
}, sn = (e, t, n) => {
	let r = E(e.items, t);
	if (!r || r.parent?.id === n) return;
	let i = n === void 0 ? cn(e, t) : ln(e, t, n);
	if (Pt(e, t, n, an), !i) return;
	let a = E(e.items, t), o = E(e.items, i.id);
	if (!a || !o || a.siblings !== o.siblings) return;
	a.siblings.splice(a.index, 1);
	let s = E(e.items, i.id);
	s?.siblings.splice((s?.index ?? 0) + 1, 0, a.item);
}, cn = (e, t) => {
	let n = kt(e.items, t);
	return n[n.length - 1];
}, ln = (e, t, n) => {
	let r = kt(e.items, t), i = r.findIndex((e) => e.id === n);
	return i > 0 ? r[i - 1] : void 0;
}, un = (e, t, n) => {
	let r = E(e.items, t)?.item;
	r && T(r) && !r.grouped && !r.locked && (r.background = n);
}, dn = 32, fn = 256, pn = () => {
	let e = i.inspector;
	return [
		{
			key: "enabled",
			label: e.backgroundEnabled,
			shape: "boolean",
			section: "appearance",
			default: !1
		},
		{
			key: "fill",
			label: e.backgroundFill,
			shape: "color",
			section: "appearance",
			nullable: !0
		},
		{
			key: "outline",
			label: e.backgroundOutline,
			shape: "color",
			section: "appearance",
			default: "black"
		},
		{
			key: "width",
			label: e.backgroundWidth,
			shape: "number",
			section: "appearance",
			unit: "px",
			min: 0,
			max: dn,
			default: 1
		},
		{
			key: "radius",
			label: e.backgroundRadius,
			shape: "number",
			section: "appearance",
			unit: "px",
			min: 0,
			max: fn,
			default: 0
		}
	];
}, mn = (e) => {
	let t = e.background ?? Zt();
	return {
		enabled: e.background !== null,
		fill: t.fill,
		outline: t.outline,
		width: t.width,
		radius: t.radius
	};
}, hn = (e, t, n) => typeof e != "number" || !Number.isFinite(e) ? t : Math.min(n, Math.max(0, Math.round(e))), gn = (e) => {
	if (e.enabled !== !0) return null;
	let t = Zt(), n = "fill" in e ? e.fill : t.fill;
	return {
		fill: typeof n == "string" ? n : null,
		outline: typeof e.outline == "string" ? e.outline : t.outline,
		width: hn(e.width, t.width, dn),
		radius: hn(e.radius, t.radius, fn)
	};
}, _n = (e, t) => Lt(e.items, t).filter((n) => !kt(e.items, n).some((e) => t.includes(e.id))), vn = (e, t) => ({ items: _n(e, t).flatMap((t) => {
	let n = E(e.items, t);
	if (!n) return [];
	let r = structuredClone(n.item);
	return w(r, n.offset.x, n.offset.y), [r];
}) }), yn = (e, t) => {
	if (e.id = y(), e.name = _(t, g(e)), t.push(e), T(e)) for (let n of e.children) yn(n, t);
}, bn = (e, t) => {
	let n = t.at(-1), r = n ? E(e.items, n) : void 0;
	return r ? r.item.kind === "container" && !r.item.grouped ? { parentId: r.item.id } : {
		parentId: r.parent?.id,
		afterId: r.item.id
	} : {};
}, xn = (e, t) => {
	let n = t ? E(e.items, t) : void 0;
	return !n || !T(n.item) ? {
		x: 0,
		y: 0
	} : {
		x: n.offset.x + n.item.x,
		y: n.offset.y + n.item.y
	};
}, Sn = (e) => e.items.length > 0 ? $t(e.items.map((e) => C(e))) : void 0, Cn = (e, t, n, r) => {
	let i = Sn(t);
	if (!i) return [];
	let a = "anchor" in r ? {
		x: r.anchor.x - i.x,
		y: r.anchor.y - i.y
	} : r.delta, o = xn(e, n.parentId), s = O(e.items), c = n.parentId ? E(e.items, n.parentId)?.item : void 0, l = c && T(c) ? c.children : e.items, u = n.afterId ? l.findIndex((e) => e.id === n.afterId) : -1, d = u >= 0 ? u + 1 : l.length;
	return t.items.map((e) => {
		let t = structuredClone(e);
		return w(t, a.x - o.x, a.y - o.y), yn(t, s), l.splice(d, 0, t), d += 1, t.id;
	});
}, wn = (e, t) => {
	let n = O(e.items);
	return _n(e, t).flatMap((t) => {
		let r = E(e.items, t);
		if (!r) return [];
		let i = structuredClone(r.item);
		return w(i, 8, 8), yn(i, n), r.siblings.splice(r.siblings.indexOf(r.item) + 1, 0, i), [i.id];
	});
}, Tn = (e, t, n, r, i, a) => {
	let o = t.flatMap((t) => {
		let n = E(e.items, t);
		return n && !n.item.locked && a(n.item) ? [n] : [];
	});
	if (o.length === 0) return !1;
	let s = o.map((e) => ({
		x: C(e.item).x + e.offset.x,
		y: C(e.item).y + e.offset.y,
		width: C(e.item).width,
		height: C(e.item).height
	})), c = Math.min(...s.map((e) => e.x)), l = Math.min(...s.map((e) => e.y)), u = Math.max(...s.map((e) => e.x + e.width)), d = Math.max(...s.map((e) => e.y + e.height)), f = Math.min(Math.max(n, i.x - (u - c) - c), i.x + i.width - c), p = Math.min(Math.max(r, i.y - (d - l) - l), i.y + i.height - l);
	if (f === 0 && p === 0) return !1;
	for (let { item: e } of o) w(e, f, p);
	return !0;
}, En = "visible", Dn = (e) => typeof e == "string" && (e.includes("{{") || e.includes("{%")), On = "\\", kn = (e) => `'${e.replaceAll(On, "\\\\").replaceAll("'", `${On}'`)}'`, An = (e) => typeof e == "string" ? `{{ ${kn(e)} }}` : typeof e == "boolean" || typeof e == "number" ? `{{ ${e} }}` : "{{ none }}", jn = "{\n  \"bw\": {\n    \"schemes\": [\n      \"MONO\"\n    ],\n    \"accent\": \"black\",\n    \"colors\": [\n      {\n        \"id\": \"black\",\n        \"value\": \"black\",\n        \"hex\": \"#000000\"\n      },\n      {\n        \"id\": \"white\",\n        \"value\": \"white\",\n        \"hex\": \"#ffffff\"\n      }\n    ]\n  },\n  \"bwr\": {\n    \"schemes\": [\n      \"BWR\"\n    ],\n    \"accent\": \"red\",\n    \"colors\": [\n      {\n        \"id\": \"black\",\n        \"value\": \"black\",\n        \"hex\": \"#000000\"\n      },\n      {\n        \"id\": \"white\",\n        \"value\": \"white\",\n        \"hex\": \"#ffffff\"\n      },\n      {\n        \"id\": \"red\",\n        \"value\": \"red\",\n        \"hex\": \"#ff0000\"\n      }\n    ]\n  },\n  \"bwy\": {\n    \"schemes\": [\n      \"BWY\"\n    ],\n    \"accent\": \"yellow\",\n    \"colors\": [\n      {\n        \"id\": \"black\",\n        \"value\": \"black\",\n        \"hex\": \"#000000\"\n      },\n      {\n        \"id\": \"white\",\n        \"value\": \"white\",\n        \"hex\": \"#ffffff\"\n      },\n      {\n        \"id\": \"yellow\",\n        \"value\": \"yellow\",\n        \"hex\": \"#ffff00\"\n      }\n    ]\n  },\n  \"bwry\": {\n    \"schemes\": [\n      \"BWRY\"\n    ],\n    \"accent\": \"red\",\n    \"colors\": [\n      {\n        \"id\": \"black\",\n        \"value\": \"black\",\n        \"hex\": \"#000000\"\n      },\n      {\n        \"id\": \"white\",\n        \"value\": \"white\",\n        \"hex\": \"#ffffff\"\n      },\n      {\n        \"id\": \"red\",\n        \"value\": \"red\",\n        \"hex\": \"#ff0000\"\n      },\n      {\n        \"id\": \"yellow\",\n        \"value\": \"yellow\",\n        \"hex\": \"#ffff00\"\n      }\n    ]\n  },\n  \"spectra6\": {\n    \"schemes\": [\n      \"BWGBRY\",\n      \"BWGBRY_SPLIT\"\n    ],\n    \"accent\": \"red\",\n    \"colors\": [\n      {\n        \"id\": \"black\",\n        \"value\": \"black\",\n        \"hex\": \"#000000\"\n      },\n      {\n        \"id\": \"white\",\n        \"value\": \"white\",\n        \"hex\": \"#ffffff\"\n      },\n      {\n        \"id\": \"red\",\n        \"value\": \"red\",\n        \"hex\": \"#ff0000\"\n      },\n      {\n        \"id\": \"yellow\",\n        \"value\": \"yellow\",\n        \"hex\": \"#ffff00\"\n      },\n      {\n        \"id\": \"blue\",\n        \"value\": \"blue\",\n        \"hex\": \"#0000ff\"\n      },\n      {\n        \"id\": \"green\",\n        \"value\": \"green\",\n        \"hex\": \"#00ff00\"\n      }\n    ]\n  },\n  \"seven_color\": {\n    \"schemes\": [\n      \"SEVEN_COLOR\"\n    ],\n    \"accent\": \"red\",\n    \"colors\": [\n      {\n        \"id\": \"black\",\n        \"value\": \"black\",\n        \"hex\": \"#000000\"\n      },\n      {\n        \"id\": \"white\",\n        \"value\": \"white\",\n        \"hex\": \"#ffffff\"\n      },\n      {\n        \"id\": \"red\",\n        \"value\": \"red\",\n        \"hex\": \"#ff0000\"\n      },\n      {\n        \"id\": \"yellow\",\n        \"value\": \"yellow\",\n        \"hex\": \"#ffff00\"\n      },\n      {\n        \"id\": \"blue\",\n        \"value\": \"blue\",\n        \"hex\": \"#0000ff\"\n      },\n      {\n        \"id\": \"green\",\n        \"value\": \"green\",\n        \"hex\": \"#00ff00\"\n      },\n      {\n        \"id\": \"orange\",\n        \"value\": \"#ff8000\",\n        \"hex\": \"#ff8000\"\n      }\n    ]\n  },\n  \"grayscale4\": {\n    \"schemes\": [\n      \"GRAYSCALE_4\"\n    ],\n    \"accent\": \"black\",\n    \"colors\": [\n      {\n        \"id\": \"black\",\n        \"value\": \"black\",\n        \"hex\": \"#000000\"\n      },\n      {\n        \"id\": \"gray1\",\n        \"value\": \"#555555\",\n        \"hex\": \"#555555\"\n      },\n      {\n        \"id\": \"gray2\",\n        \"value\": \"#aaaaaa\",\n        \"hex\": \"#aaaaaa\"\n      },\n      {\n        \"id\": \"white\",\n        \"value\": \"white\",\n        \"hex\": \"#ffffff\"\n      }\n    ]\n  },\n  \"grayscale16\": {\n    \"schemes\": [\n      \"GRAYSCALE_16\"\n    ],\n    \"accent\": \"black\",\n    \"colors\": [\n      {\n        \"id\": \"black\",\n        \"value\": \"black\",\n        \"hex\": \"#000000\"\n      },\n      {\n        \"id\": \"gray1\",\n        \"value\": \"#111111\",\n        \"hex\": \"#111111\"\n      },\n      {\n        \"id\": \"gray2\",\n        \"value\": \"#222222\",\n        \"hex\": \"#222222\"\n      },\n      {\n        \"id\": \"gray3\",\n        \"value\": \"#333333\",\n        \"hex\": \"#333333\"\n      },\n      {\n        \"id\": \"gray4\",\n        \"value\": \"#444444\",\n        \"hex\": \"#444444\"\n      },\n      {\n        \"id\": \"gray5\",\n        \"value\": \"#555555\",\n        \"hex\": \"#555555\"\n      },\n      {\n        \"id\": \"gray6\",\n        \"value\": \"#666666\",\n        \"hex\": \"#666666\"\n      },\n      {\n        \"id\": \"gray7\",\n        \"value\": \"#777777\",\n        \"hex\": \"#777777\"\n      },\n      {\n        \"id\": \"gray8\",\n        \"value\": \"#888888\",\n        \"hex\": \"#888888\"\n      },\n      {\n        \"id\": \"gray9\",\n        \"value\": \"#999999\",\n        \"hex\": \"#999999\"\n      },\n      {\n        \"id\": \"gray10\",\n        \"value\": \"#aaaaaa\",\n        \"hex\": \"#aaaaaa\"\n      },\n      {\n        \"id\": \"gray11\",\n        \"value\": \"#bbbbbb\",\n        \"hex\": \"#bbbbbb\"\n      },\n      {\n        \"id\": \"gray12\",\n        \"value\": \"#cccccc\",\n        \"hex\": \"#cccccc\"\n      },\n      {\n        \"id\": \"gray13\",\n        \"value\": \"#dddddd\",\n        \"hex\": \"#dddddd\"\n      },\n      {\n        \"id\": \"gray14\",\n        \"value\": \"#eeeeee\",\n        \"hex\": \"#eeeeee\"\n      },\n      {\n        \"id\": \"white\",\n        \"value\": \"white\",\n        \"hex\": \"#ffffff\"\n      }\n    ]\n  }\n}\n", Mn = Symbol.for("yaml.alias"), Nn = Symbol.for("yaml.document"), Pn = Symbol.for("yaml.map"), Fn = Symbol.for("yaml.pair"), In = Symbol.for("yaml.scalar"), Ln = Symbol.for("yaml.seq"), Rn = Symbol.for("yaml.node.type"), zn = (e) => !!e && typeof e == "object" && e[Rn] === Mn, Bn = (e) => !!e && typeof e == "object" && e[Rn] === Nn, Vn = (e) => !!e && typeof e == "object" && e[Rn] === Pn, k = (e) => !!e && typeof e == "object" && e[Rn] === Fn, A = (e) => !!e && typeof e == "object" && e[Rn] === In, Hn = (e) => !!e && typeof e == "object" && e[Rn] === Ln;
function j(e) {
	if (e && typeof e == "object") switch (e[Rn]) {
		case Pn:
		case Ln: return !0;
	}
	return !1;
}
function M(e) {
	if (e && typeof e == "object") switch (e[Rn]) {
		case Mn:
		case Pn:
		case In:
		case Ln: return !0;
	}
	return !1;
}
var Un = (e) => (A(e) || j(e)) && !!e.anchor, Wn = Symbol("break visit"), Gn = Symbol("skip children"), Kn = Symbol("remove node");
function qn(e, t) {
	let n = Yn(t);
	Bn(e) ? Jn(null, e.contents, n, Object.freeze([e])) === Kn && (e.contents = null) : Jn(null, e, n, Object.freeze([]));
}
qn.BREAK = Wn, qn.SKIP = Gn, qn.REMOVE = Kn;
function Jn(e, t, n, r) {
	let i = Xn(e, t, n, r);
	if (M(i) || k(i)) return Zn(e, r, i), Jn(e, i, n, r);
	if (typeof i != "symbol") {
		if (j(t)) {
			r = Object.freeze(r.concat(t));
			for (let e = 0; e < t.items.length; ++e) {
				let i = Jn(e, t.items[e], n, r);
				if (typeof i == "number") e = i - 1;
				else if (i === Wn) return Wn;
				else i === Kn && (t.items.splice(e, 1), --e);
			}
		} else if (k(t)) {
			r = Object.freeze(r.concat(t));
			let e = Jn("key", t.key, n, r);
			if (e === Wn) return Wn;
			e === Kn && (t.key = null);
			let i = Jn("value", t.value, n, r);
			if (i === Wn) return Wn;
			i === Kn && (t.value = null);
		}
	}
	return i;
}
function Yn(e) {
	return typeof e == "object" && (e.Collection || e.Node || e.Value) ? Object.assign({
		Alias: e.Node,
		Map: e.Node,
		Scalar: e.Node,
		Seq: e.Node
	}, e.Value && {
		Map: e.Value,
		Scalar: e.Value,
		Seq: e.Value
	}, e.Collection && {
		Map: e.Collection,
		Seq: e.Collection
	}, e) : e;
}
function Xn(e, t, n, r) {
	if (typeof n == "function") return n(e, t, r);
	if (Vn(t)) return n.Map?.(e, t, r);
	if (Hn(t)) return n.Seq?.(e, t, r);
	if (k(t)) return n.Pair?.(e, t, r);
	if (A(t)) return n.Scalar?.(e, t, r);
	if (zn(t)) return n.Alias?.(e, t, r);
}
function Zn(e, t, n) {
	let r = t[t.length - 1];
	if (j(r)) r.items[e] = n;
	else if (k(r)) e === "key" ? r.key = n : r.value = n;
	else if (Bn(r)) r.contents = n;
	else {
		let e = zn(r) ? "alias" : "scalar";
		throw Error(`Cannot replace node with ${e} parent`);
	}
}
//#endregion
//#region node_modules/yaml/browser/dist/doc/directives.js
var Qn = {
	"!": "%21",
	",": "%2C",
	"[": "%5B",
	"]": "%5D",
	"{": "%7B",
	"}": "%7D"
}, $n = (e) => e.replace(/[!,[\]{}]/g, (e) => Qn[e]), er = class e {
	constructor(t, n) {
		this.docStart = null, this.docEnd = !1, this.yaml = Object.assign({}, e.defaultYaml, t), this.tags = Object.assign({}, e.defaultTags, n);
	}
	clone() {
		let t = new e(this.yaml, this.tags);
		return t.docStart = this.docStart, t;
	}
	atDocument() {
		let t = new e(this.yaml, this.tags);
		switch (this.yaml.version) {
			case "1.1":
				this.atNextDocument = !0;
				break;
			case "1.2": this.atNextDocument = !1, this.yaml = {
				explicit: e.defaultYaml.explicit,
				version: "1.2"
			}, this.tags = Object.assign({}, e.defaultTags);
		}
		return t;
	}
	add(t, n) {
		this.atNextDocument &&= (this.yaml = {
			explicit: e.defaultYaml.explicit,
			version: "1.1"
		}, this.tags = Object.assign({}, e.defaultTags), !1);
		let r = t.trim().split(/[ \t]+/), i = r.shift();
		switch (i) {
			case "%TAG": {
				if (r.length !== 2 && (n(0, "%TAG directive should contain exactly two parts"), r.length < 2)) return !1;
				let [e, t] = r;
				return this.tags[e] = t, !0;
			}
			case "%YAML": {
				if (this.yaml.explicit = !0, r.length !== 1) return n(0, "%YAML directive should contain exactly one part"), !1;
				let [e] = r;
				if (e === "1.1" || e === "1.2") return this.yaml.version = e, !0;
				{
					let t = /^\d+\.\d+$/.test(e);
					return n(6, `Unsupported YAML version ${e}`, t), !1;
				}
			}
			default: return n(0, `Unknown directive ${i}`, !0), !1;
		}
	}
	tagName(e, t) {
		if (e === "!") return "!";
		if (e[0] !== "!") return t(`Not a valid tag: ${e}`), null;
		if (e[1] === "<") {
			let n = e.slice(2, -1);
			return n === "!" || n === "!!" ? (t(`Verbatim tags aren't resolved, so ${e} is invalid.`), null) : (e[e.length - 1] !== ">" && t("Verbatim tags must end with a >"), n);
		}
		let [, n, r] = e.match(/^(.*!)([^!]*)$/s);
		r || t(`The ${e} tag has no suffix`);
		let i = this.tags[n];
		if (i) try {
			return i + decodeURIComponent(r);
		} catch (e) {
			return t(String(e)), null;
		}
		return n === "!" ? e : (t(`Could not resolve tag: ${e}`), null);
	}
	tagString(e) {
		for (let [t, n] of Object.entries(this.tags)) if (e.startsWith(n)) return t + $n(e.substring(n.length));
		return e[0] === "!" ? e : `!<${e}>`;
	}
	toString(e) {
		let t = this.yaml.explicit ? [`%YAML ${this.yaml.version || "1.2"}`] : [], n = Object.entries(this.tags), r;
		if (e && n.length > 0 && M(e.contents)) {
			let t = {};
			qn(e.contents, (e, n) => {
				M(n) && n.tag && (t[n.tag] = !0);
			}), r = Object.keys(t);
		} else r = [];
		for (let [i, a] of n) (i !== "!!" || a !== "tag:yaml.org,2002:") && (!e || r.some((e) => e.startsWith(a))) && t.push(`%TAG ${i} ${a}`);
		return t.join("\n");
	}
};
er.defaultYaml = {
	explicit: !1,
	version: "1.2"
}, er.defaultTags = { "!!": "tag:yaml.org,2002:" };
//#endregion
//#region node_modules/yaml/browser/dist/doc/anchors.js
function tr(e) {
	if (/[\x00-\x19\s,[\]{}]/.test(e)) {
		let t = `Anchor must not contain whitespace or control characters: ${JSON.stringify(e)}`;
		throw Error(t);
	}
	return !0;
}
function nr(e) {
	let t = /* @__PURE__ */ new Set();
	return qn(e, { Value(e, n) {
		n.anchor && t.add(n.anchor);
	} }), t;
}
function rr(e, t) {
	for (let n = 1;; ++n) {
		let r = `${e}${n}`;
		if (!t.has(r)) return r;
	}
}
function ir(e, t) {
	let n = [], r = /* @__PURE__ */ new Map(), i = null;
	return {
		onAnchor: (r) => {
			n.push(r), i ??= nr(e);
			let a = rr(t, i);
			return i.add(a), a;
		},
		setAnchors: () => {
			for (let e of n) {
				let t = r.get(e);
				if (typeof t == "object" && t.anchor && (A(t.node) || j(t.node))) t.node.anchor = t.anchor;
				else {
					let t = /* @__PURE__ */ Error("Failed to resolve repeated object (this should not happen)");
					throw t.source = e, t;
				}
			}
		},
		sourceObjects: r
	};
}
//#endregion
//#region node_modules/yaml/browser/dist/doc/applyReviver.js
function ar(e, t, n, r) {
	if (r && typeof r == "object") {
		if (Array.isArray(r)) for (let t = 0, n = r.length; t < n; ++t) {
			let n = r[t], i = ar(e, r, String(t), n);
			i === void 0 ? delete r[t] : i !== n && (r[t] = i);
		}
		else if (r instanceof Map) for (let t of Array.from(r.keys())) {
			let n = r.get(t), i = ar(e, r, t, n);
			i === void 0 ? r.delete(t) : i !== n && r.set(t, i);
		}
		else if (r instanceof Set) for (let t of Array.from(r)) {
			let n = ar(e, r, t, t);
			n === void 0 ? r.delete(t) : n !== t && (r.delete(t), r.add(n));
		}
		else for (let [t, n] of Object.entries(r)) {
			let i = ar(e, r, t, n);
			i === void 0 ? delete r[t] : i !== n && (r[t] = i);
		}
	}
	return e.call(t, n, r);
}
//#endregion
//#region node_modules/yaml/browser/dist/nodes/toJS.js
function or(e, t, n) {
	if (Array.isArray(e)) return e.map((e, t) => or(e, String(t), n));
	if (e && typeof e.toJSON == "function") {
		if (!n || !Un(e)) return e.toJSON(t, n);
		let r = {
			aliasCount: 0,
			count: 1,
			res: void 0
		};
		n.anchors.set(e, r), n.onCreate = (e) => {
			r.res = e, delete n.onCreate;
		};
		let i = e.toJSON(t, n);
		return n.onCreate && n.onCreate(i), i;
	}
	return typeof e == "bigint" && !n?.keep ? Number(e) : e;
}
//#endregion
//#region node_modules/yaml/browser/dist/nodes/Node.js
var sr = class {
	constructor(e) {
		Object.defineProperty(this, Rn, { value: e });
	}
	clone() {
		let e = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
		return this.range && (e.range = this.range.slice()), e;
	}
	toJS(e, { mapAsMap: t, maxAliasCount: n, onAnchor: r, reviver: i } = {}) {
		if (!Bn(e)) throw TypeError("A document argument is required");
		let a = {
			anchors: /* @__PURE__ */ new Map(),
			doc: e,
			keep: !0,
			mapAsMap: t === !0,
			mapKeyWarned: !1,
			maxAliasCount: typeof n == "number" ? n : 100
		}, o = or(this, "", a);
		if (typeof r == "function") for (let { count: e, res: t } of a.anchors.values()) r(t, e);
		return typeof i == "function" ? ar(i, { "": o }, "", o) : o;
	}
}, cr = class extends sr {
	constructor(e) {
		super(Mn), this.source = e, Object.defineProperty(this, "tag", { set() {
			throw Error("Alias nodes cannot have tags");
		} });
	}
	resolve(e, t) {
		if (t?.maxAliasCount === 0) throw ReferenceError("Alias resolution is disabled");
		let n;
		t?.aliasResolveCache ? n = t.aliasResolveCache : (n = [], qn(e, { Node: (e, t) => {
			(zn(t) || Un(t)) && n.push(t);
		} }), t && (t.aliasResolveCache = n));
		let r;
		for (let e of n) {
			if (e === this) break;
			e.anchor === this.source && (r = e);
		}
		if (r && t) {
			let { anchors: e, doc: n, maxAliasCount: i } = t, a = e.get(r);
			/* istanbul ignore if */
			if (a ||= (or(r, null, t), e.get(r)), a?.res === void 0) throw ReferenceError("This should not happen: Alias anchor was not resolved?");
			if (i >= 0 && (a.count += 1, a.aliasCount === 0 && (a.aliasCount = lr(n, r, e)), a.count * a.aliasCount > i)) throw ReferenceError("Excessive alias count indicates a resource exhaustion attack");
		}
		return r;
	}
	toJSON(e, t) {
		if (!t) return { source: this.source };
		let n = this.resolve(t.doc, t);
		if (!n) {
			let e = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
			throw ReferenceError(e);
		}
		return t.anchors.get(n).res;
	}
	toString(e, t, n) {
		let r = `*${this.source}`;
		if (e) {
			if (tr(this.source), e.options.verifyAliasOrder && !e.anchors.has(this.source)) {
				let e = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
				throw Error(e);
			}
			if (e.implicitKey) return `${r} `;
		}
		return r;
	}
};
function lr(e, t, n) {
	if (zn(t)) {
		let r = t.resolve(e), i = n && r && n.get(r);
		return i ? i.count * i.aliasCount : 0;
	}
	if (j(t)) {
		let r = 0;
		for (let i of t.items) {
			let t = lr(e, i, n);
			t > r && (r = t);
		}
		return r;
	}
	if (k(t)) {
		let r = lr(e, t.key, n), i = lr(e, t.value, n);
		return Math.max(r, i);
	}
	return 1;
}
//#endregion
//#region node_modules/yaml/browser/dist/nodes/Scalar.js
var ur = (e) => !e || typeof e != "function" && typeof e != "object", N = class extends sr {
	constructor(e) {
		super(In), this.value = e;
	}
	toJSON(e, t) {
		return t?.keep ? this.value : or(this.value, e, t);
	}
	toString() {
		return String(this.value);
	}
};
N.BLOCK_FOLDED = "BLOCK_FOLDED", N.BLOCK_LITERAL = "BLOCK_LITERAL", N.PLAIN = "PLAIN", N.QUOTE_DOUBLE = "QUOTE_DOUBLE", N.QUOTE_SINGLE = "QUOTE_SINGLE";
//#endregion
//#region node_modules/yaml/browser/dist/doc/createNode.js
var dr = "tag:yaml.org,2002:";
function fr(e, t, n) {
	if (t) {
		let e = n.filter((e) => e.tag === t), r = e.find((e) => !e.format) ?? e[0];
		if (!r) throw Error(`Tag ${t} not found`);
		return r;
	}
	return n.find((t) => t.identify?.(e) && !t.format);
}
function pr(e, t, n) {
	if (Bn(e) && (e = e.contents), M(e)) return e;
	if (k(e)) {
		let t = n.schema[Pn].createNode?.(n.schema, null, n);
		return t.items.push(e), t;
	}
	(e instanceof String || e instanceof Number || e instanceof Boolean || typeof BigInt < "u" && e instanceof BigInt) && (e = e.valueOf());
	let { aliasDuplicateObjects: r, onAnchor: i, onTagObj: a, schema: o, sourceObjects: s } = n, c;
	if (r && e && typeof e == "object") {
		if (c = s.get(e), c) return c.anchor ?? (c.anchor = i(e)), new cr(c.anchor);
		c = {
			anchor: null,
			node: null
		}, s.set(e, c);
	}
	t?.startsWith("!!") && (t = dr + t.slice(2));
	let l = fr(e, t, o.tags);
	if (!l) {
		if (e && typeof e.toJSON == "function" && (e = e.toJSON()), !e || typeof e != "object") {
			let t = new N(e);
			return c && (c.node = t), t;
		}
		l = e instanceof Map ? o[Pn] : Symbol.iterator in Object(e) ? o[Ln] : o[Pn];
	}
	a && (a(l), delete n.onTagObj);
	let u = l?.createNode ? l.createNode(n.schema, e, n) : typeof l?.nodeClass?.from == "function" ? l.nodeClass.from(n.schema, e, n) : new N(e);
	return t ? u.tag = t : l.default || (u.tag = l.tag), c && (c.node = u), u;
}
//#endregion
//#region node_modules/yaml/browser/dist/nodes/Collection.js
function mr(e, t, n) {
	let r = n;
	for (let e = t.length - 1; e >= 0; --e) {
		let n = t[e];
		if (typeof n == "number" && Number.isInteger(n) && n >= 0) {
			let e = [];
			e[n] = r, r = e;
		} else r = /* @__PURE__ */ new Map([[n, r]]);
	}
	return pr(r, void 0, {
		aliasDuplicateObjects: !1,
		keepUndefined: !1,
		onAnchor: () => {
			throw Error("This should not happen, please report a bug.");
		},
		schema: e,
		sourceObjects: /* @__PURE__ */ new Map()
	});
}
var hr = (e) => e == null || typeof e == "object" && !!e[Symbol.iterator]().next().done, gr = class extends sr {
	constructor(e, t) {
		super(e), Object.defineProperty(this, "schema", {
			value: t,
			configurable: !0,
			enumerable: !1,
			writable: !0
		});
	}
	clone(e) {
		let t = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
		return e && (t.schema = e), t.items = t.items.map((t) => M(t) || k(t) ? t.clone(e) : t), this.range && (t.range = this.range.slice()), t;
	}
	addIn(e, t) {
		if (hr(e)) this.add(t);
		else {
			let [n, ...r] = e, i = this.get(n, !0);
			if (j(i)) i.addIn(r, t);
			else if (i === void 0 && this.schema) this.set(n, mr(this.schema, r, t));
			else throw Error(`Expected YAML collection at ${n}. Remaining path: ${r}`);
		}
	}
	deleteIn(e) {
		let [t, ...n] = e;
		if (n.length === 0) return this.delete(t);
		let r = this.get(t, !0);
		if (j(r)) return r.deleteIn(n);
		throw Error(`Expected YAML collection at ${t}. Remaining path: ${n}`);
	}
	getIn(e, t) {
		let [n, ...r] = e, i = this.get(n, !0);
		return r.length === 0 ? !t && A(i) ? i.value : i : j(i) ? i.getIn(r, t) : void 0;
	}
	hasAllNullValues(e) {
		return this.items.every((t) => {
			if (!k(t)) return !1;
			let n = t.value;
			return n == null || e && A(n) && n.value == null && !n.commentBefore && !n.comment && !n.tag;
		});
	}
	hasIn(e) {
		let [t, ...n] = e;
		if (n.length === 0) return this.has(t);
		let r = this.get(t, !0);
		return j(r) ? r.hasIn(n) : !1;
	}
	setIn(e, t) {
		let [n, ...r] = e;
		if (r.length === 0) this.set(n, t);
		else {
			let e = this.get(n, !0);
			if (j(e)) e.setIn(r, t);
			else if (e === void 0 && this.schema) this.set(n, mr(this.schema, r, t));
			else throw Error(`Expected YAML collection at ${n}. Remaining path: ${r}`);
		}
	}
}, _r = (e) => e.replace(/^(?!$)(?: $)?/gm, "#");
function vr(e, t) {
	return /^\n+$/.test(e) ? e.substring(1) : t ? e.replace(/^(?! *$)/gm, t) : e;
}
var yr = (e, t, n) => e.endsWith("\n") ? vr(n, t) : n.includes("\n") ? "\n" + vr(n, t) : (e.endsWith(" ") ? "" : " ") + n, br = "flow", xr = "block", Sr = "quoted";
function Cr(e, t, n = "flow", { indentAtStart: r, lineWidth: i = 80, minContentWidth: a = 20, onFold: o, onOverflow: s } = {}) {
	if (!i || i < 0) return e;
	i < a && (a = 0);
	let c = Math.max(1 + a, 1 + i - t.length);
	if (e.length <= c) return e;
	let l = [], u = {}, d = i - t.length;
	typeof r == "number" && (r > i - Math.max(2, a) ? l.push(0) : d = i - r);
	let f, p, m = !1, h = -1, g = -1, _ = -1;
	n === "block" && (h = wr(e, h, t.length), h !== -1 && (d = h + c));
	for (let r; r = e[h += 1];) {
		if (n === "quoted" && r === "\\") {
			switch (g = h, e[h + 1]) {
				case "x":
					h += 3;
					break;
				case "u":
					h += 5;
					break;
				case "U":
					h += 9;
					break;
				default: h += 1;
			}
			_ = h;
		}
		if (r === "\n") n === "block" && (h = wr(e, h, t.length)), d = h + t.length + c, f = void 0;
		else {
			if (r === " " && p && p !== " " && p !== "\n" && p !== "	") {
				let t = e[h + 1];
				t && t !== " " && t !== "\n" && t !== "	" && (f = h);
			}
			if (h >= d) {
				if (f) l.push(f), d = f + c, f = void 0;
				else if (n === "quoted") {
					for (; p === " " || p === "	";) p = r, r = e[h += 1], m = !0;
					let t = h > _ + 1 ? h - 2 : g - 1;
					if (u[t]) return e;
					l.push(t), u[t] = !0, d = t + c, f = void 0;
				} else m = !0;
			}
		}
		p = r;
	}
	if (m && s && s(), l.length === 0) return e;
	o && o();
	let v = e.slice(0, l[0]);
	for (let r = 0; r < l.length; ++r) {
		let i = l[r], a = l[r + 1] || e.length;
		i === 0 ? v = `\n${t}${e.slice(0, a)}` : (n === "quoted" && u[i] && (v += `${e[i]}\\`), v += `\n${t}${e.slice(i + 1, a)}`);
	}
	return v;
}
function wr(e, t, n) {
	let r = t, i = t + 1, a = e[i];
	for (; a === " " || a === "	";) if (t < i + n) a = e[++t];
	else {
		do
			a = e[++t];
		while (a && a !== "\n");
		r = t, i = t + 1, a = e[i];
	}
	return r;
}
//#endregion
//#region node_modules/yaml/browser/dist/stringify/stringifyString.js
var Tr = (e, t) => ({
	indentAtStart: t ? e.indent.length : e.indentAtStart,
	lineWidth: e.options.lineWidth,
	minContentWidth: e.options.minContentWidth
}), Er = (e) => /^(%|---|\.\.\.)/m.test(e);
function Dr(e, t, n) {
	if (!t || t < 0) return !1;
	let r = t - n, i = e.length;
	if (i <= r) return !1;
	for (let t = 0, n = 0; t < i; ++t) if (e[t] === "\n") {
		if (t - n > r) return !0;
		if (n = t + 1, i - n <= r) return !1;
	}
	return !0;
}
function Or(e, t) {
	let n = JSON.stringify(e);
	if (t.options.doubleQuotedAsJSON) return n;
	let { implicitKey: r } = t, i = t.options.doubleQuotedMinMultiLineLength, a = t.indent || (Er(e) ? "  " : ""), o = "", s = 0;
	for (let e = 0, t = n[e]; t; t = n[++e]) if (t === " " && n[e + 1] === "\\" && n[e + 2] === "n" && (o += n.slice(s, e) + "\\ ", e += 1, s = e, t = "\\"), t === "\\") switch (n[e + 1]) {
		case "u":
			{
				o += n.slice(s, e);
				let t = n.substr(e + 2, 4);
				switch (t) {
					case "0000":
						o += "\\0";
						break;
					case "0007":
						o += "\\a";
						break;
					case "000b":
						o += "\\v";
						break;
					case "001b":
						o += "\\e";
						break;
					case "0085":
						o += "\\N";
						break;
					case "00a0":
						o += "\\_";
						break;
					case "2028":
						o += "\\L";
						break;
					case "2029":
						o += "\\P";
						break;
					default: t.substr(0, 2) === "00" ? o += "\\x" + t.substr(2) : o += n.substr(e, 6);
				}
				e += 5, s = e + 1;
			}
			break;
		case "n":
			if (r || n[e + 2] === "\"" || n.length < i) e += 1;
			else {
				for (o += n.slice(s, e) + "\n\n"; n[e + 2] === "\\" && n[e + 3] === "n" && n[e + 4] !== "\"";) o += "\n", e += 2;
				o += a, n[e + 2] === " " && (o += "\\"), e += 1, s = e + 1;
			}
			break;
		default: e += 1;
	}
	return o = s ? o + n.slice(s) : n, r ? o : Cr(o, a, Sr, Tr(t, !1));
}
function kr(e, t) {
	if (t.options.singleQuote === !1 || t.implicitKey && e.includes("\n") || /[ \t]\n|\n[ \t]/.test(e)) return Or(e, t);
	let n = t.indent || (Er(e) ? "  " : ""), r = "'" + e.replace(/'/g, "''").replace(/\n+/g, `$&\n${n}`) + "'";
	return t.implicitKey ? r : Cr(r, n, br, Tr(t, !1));
}
function Ar(e, t) {
	let { singleQuote: n } = t.options, r;
	if (n === !1) r = Or;
	else {
		let t = e.includes("\""), i = e.includes("'");
		r = t && !i ? kr : i && !t ? Or : n ? kr : Or;
	}
	return r(e, t);
}
var jr;
try {
	jr = /* @__PURE__ */ RegExp("(^|(?<!\n))\n+(?!\n|$)", "g");
} catch {
	jr = /\n+(?!\n|$)/g;
}
function Mr({ comment: e, type: t, value: n }, r, i, a) {
	let { blockQuote: o, commentString: s, lineWidth: c } = r.options;
	if (!o || /\n[\t ]+$/.test(n)) return Ar(n, r);
	let l = r.indent || (r.forceBlockIndent || Er(n) ? "  " : ""), u = o === "literal" ? !0 : o === "folded" || t === N.BLOCK_FOLDED ? !1 : t === N.BLOCK_LITERAL || !Dr(n, c, l.length);
	if (!n) return u ? "|\n" : ">\n";
	let d, f;
	for (f = n.length; f > 0; --f) {
		let e = n[f - 1];
		if (e !== "\n" && e !== "	" && e !== " ") break;
	}
	let p = n.substring(f), m = p.indexOf("\n");
	m === -1 ? d = "-" : n === p || m !== p.length - 1 ? (d = "+", a && a()) : d = "", p &&= (n = n.slice(0, -p.length), p[p.length - 1] === "\n" && (p = p.slice(0, -1)), p.replace(jr, `$&${l}`));
	let h = !1, g, _ = -1;
	for (g = 0; g < n.length; ++g) {
		let e = n[g];
		if (e === " ") h = !0;
		else if (e === "\n") _ = g;
		else break;
	}
	let v = n.substring(0, _ < g ? _ + 1 : g);
	v &&= (n = n.substring(v.length), v.replace(/\n+/g, `$&${l}`));
	let y = (h ? l ? "2" : "1" : "") + d;
	if (e && (y += " " + s(e.replace(/ ?[\r\n]+/g, " ")), i && i()), !u) {
		let e = n.replace(/\n+/g, "\n$&").replace(/(?:^|\n)([\t ].*)(?:([\n\t ]*)\n(?![\n\t ]))?/g, "$1$2").replace(/\n+/g, `$&${l}`), i = !1, a = Tr(r, !0);
		o !== "folded" && t !== N.BLOCK_FOLDED && (a.onOverflow = () => {
			i = !0;
		});
		let s = Cr(`${v}${e}${p}`, l, xr, a);
		if (!i) return `>${y}\n${l}${s}`;
	}
	return n = n.replace(/\n+/g, `$&${l}`), `|${y}\n${l}${v}${n}${p}`;
}
function Nr(e, t, n, r) {
	let { type: i, value: a } = e, { actualString: o, implicitKey: s, indent: c, indentStep: l, inFlow: u } = t;
	if (s && a.includes("\n") || u && /[[\]{},]/.test(a)) return Ar(a, t);
	if (/^[\n\t ,[\]{}#&*!|>'"%@`]|^[?-]$|^[?-][ \t]|[\n:][ \t]|[ \t]\n|[\n\t ]#|[\n\t :]$/.test(a)) return s || u || !a.includes("\n") ? Ar(a, t) : Mr(e, t, n, r);
	if (!s && !u && i !== N.PLAIN && a.includes("\n")) return Mr(e, t, n, r);
	if (Er(a)) {
		if (c === "") return t.forceBlockIndent = !0, Mr(e, t, n, r);
		if (s && c === l) return Ar(a, t);
	}
	let d = a.replace(/\n+/g, `$&\n${c}`);
	if (o) {
		let e = (e) => e.default && e.tag !== "tag:yaml.org,2002:str" && e.test?.test(d), { compat: n, tags: r } = t.doc.schema;
		if (r.some(e) || n?.some(e)) return Ar(a, t);
	}
	return s ? d : Cr(d, c, br, Tr(t, !1));
}
function Pr(e, t, n, r) {
	let { implicitKey: i, inFlow: a } = t, o = typeof e.value == "string" ? e : Object.assign({}, e, { value: String(e.value) }), { type: s } = e;
	s !== N.QUOTE_DOUBLE && /[\x00-\x08\x0b-\x1f\x7f-\x9f\u{D800}-\u{DFFF}]/u.test(o.value) && (s = N.QUOTE_DOUBLE);
	let c = (e) => {
		switch (e) {
			case N.BLOCK_FOLDED:
			case N.BLOCK_LITERAL: return i || a ? Ar(o.value, t) : Mr(o, t, n, r);
			case N.QUOTE_DOUBLE: return Or(o.value, t);
			case N.QUOTE_SINGLE: return kr(o.value, t);
			case N.PLAIN: return Nr(o, t, n, r);
			default: return null;
		}
	}, l = c(s);
	if (l === null) {
		let { defaultKeyType: e, defaultStringType: n } = t.options, r = i && e || n;
		if (l = c(r), l === null) throw Error(`Unsupported default string type ${r}`);
	}
	return l;
}
//#endregion
//#region node_modules/yaml/browser/dist/stringify/stringify.js
function Fr(e, t) {
	let n = Object.assign({
		blockQuote: !0,
		commentString: _r,
		defaultKeyType: null,
		defaultStringType: "PLAIN",
		directives: null,
		doubleQuotedAsJSON: !1,
		doubleQuotedMinMultiLineLength: 40,
		falseStr: "false",
		flowCollectionPadding: !0,
		indentSeq: !0,
		lineWidth: 80,
		minContentWidth: 20,
		nullStr: "null",
		simpleKeys: !1,
		singleQuote: null,
		trailingComma: !1,
		trueStr: "true",
		verifyAliasOrder: !0
	}, e.schema.toStringOptions, t), r;
	switch (n.collectionStyle) {
		case "block":
			r = !1;
			break;
		case "flow":
			r = !0;
			break;
		default: r = null;
	}
	return {
		anchors: /* @__PURE__ */ new Set(),
		doc: e,
		flowCollectionPadding: n.flowCollectionPadding ? " " : "",
		indent: "",
		indentStep: typeof n.indent == "number" ? " ".repeat(n.indent) : "  ",
		inFlow: r,
		options: n
	};
}
function Ir(e, t) {
	if (t.tag) {
		let n = e.filter((e) => e.tag === t.tag);
		if (n.length > 0) return n.find((e) => e.format === t.format) ?? n[0];
	}
	let n, r;
	if (A(t)) {
		r = t.value;
		let i = e.filter((e) => e.identify?.(r));
		if (i.length > 1) {
			let e = i.filter((e) => e.test);
			e.length > 0 && (i = e);
		}
		n = i.find((e) => e.format === t.format) ?? i.find((e) => !e.format);
	} else r = t, n = e.find((e) => e.nodeClass && r instanceof e.nodeClass);
	if (!n) {
		let e = r?.constructor?.name ?? (r === null ? "null" : typeof r);
		throw Error(`Tag not resolved for ${e} value`);
	}
	return n;
}
function Lr(e, t, { anchors: n, doc: r }) {
	if (!r.directives) return "";
	let i = [], a = (A(e) || j(e)) && e.anchor;
	a && tr(a) && (n.add(a), i.push(`&${a}`));
	let o = e.tag ?? (t.default ? null : t.tag);
	return o && i.push(r.directives.tagString(o)), i.join(" ");
}
function Rr(e, t, n, r) {
	if (k(e)) return e.toString(t, n, r);
	if (zn(e)) {
		if (t.doc.directives) return e.toString(t);
		if (t.resolvedAliases?.has(e)) throw TypeError("Cannot stringify circular structure without alias nodes");
		t.resolvedAliases ? t.resolvedAliases.add(e) : t.resolvedAliases = /* @__PURE__ */ new Set([e]), e = e.resolve(t.doc);
	}
	let i, a = M(e) ? e : t.doc.createNode(e, { onTagObj: (e) => i = e });
	i ??= Ir(t.doc.schema.tags, a);
	let o = Lr(a, i, t);
	o.length > 0 && (t.indentAtStart = (t.indentAtStart ?? 0) + o.length + 1);
	let s = typeof i.stringify == "function" ? i.stringify(a, t, n, r) : A(a) ? Pr(a, t, n, r) : a.toString(t, n, r);
	return o ? A(a) || s[0] === "{" || s[0] === "[" ? `${o} ${s}` : `${o}\n${t.indent}${s}` : s;
}
//#endregion
//#region node_modules/yaml/browser/dist/stringify/stringifyPair.js
function zr({ key: e, value: t }, n, r, i) {
	let { allNullValues: a, doc: o, indent: s, indentStep: c, options: { commentString: l, indentSeq: u, simpleKeys: d } } = n, f = M(e) && e.comment || null;
	if (d) {
		if (f) throw Error("With simple keys, key nodes cannot have comments");
		if (j(e) || !M(e) && typeof e == "object") throw Error("With simple keys, collection cannot be used as a key value");
	}
	let p = !d && (!e || f && t == null && !n.inFlow || j(e) || (A(e) ? e.type === N.BLOCK_FOLDED || e.type === N.BLOCK_LITERAL : typeof e == "object"));
	n = Object.assign({}, n, {
		allNullValues: !1,
		implicitKey: !p && (d || !a),
		indent: s + c
	});
	let m = !1, h = !1, g = Rr(e, n, () => m = !0, () => h = !0);
	if (!p && !n.inFlow && g.length > 1024) {
		if (d) throw Error("With simple keys, single line scalar must not span more than 1024 characters");
		p = !0;
	}
	if (n.inFlow) {
		if (a || t == null) return m && r && r(), g === "" ? "?" : p ? `? ${g}` : g;
	} else if (a && !d || t == null && p) return g = `? ${g}`, f && !m ? g += yr(g, n.indent, l(f)) : h && i && i(), g;
	m && (f = null), p ? (f && (g += yr(g, n.indent, l(f))), g = `? ${g}\n${s}:`) : (g = `${g}:`, f && (g += yr(g, n.indent, l(f))));
	let _, v, y;
	M(t) ? (_ = !!t.spaceBefore, v = t.commentBefore, y = t.comment) : (_ = !1, v = null, y = null, t && typeof t == "object" && (t = o.createNode(t))), n.implicitKey = !1, !p && !f && A(t) && (n.indentAtStart = g.length + 1), h = !1, !u && c.length >= 2 && !n.inFlow && !p && Hn(t) && !t.flow && !t.tag && !t.anchor && (n.indent = n.indent.substring(2));
	let b = !1, x = Rr(t, n, () => b = !0, () => h = !0), S = " ";
	if (f || _ || v) {
		if (S = _ ? "\n" : "", v) {
			let e = l(v);
			S += `\n${vr(e, n.indent)}`;
		}
		x === "" && !n.inFlow ? S === "\n" && y && (S = "\n\n") : S += `\n${n.indent}`;
	} else if (!p && j(t)) {
		let e = x[0], r = x.indexOf("\n"), i = r !== -1, a = n.inFlow ?? t.flow ?? t.items.length === 0;
		if (i || !a) {
			let t = !1;
			if (i && (e === "&" || e === "!")) {
				let n = x.indexOf(" ");
				e === "&" && n !== -1 && n < r && x[n + 1] === "!" && (n = x.indexOf(" ", n + 1)), (n === -1 || r < n) && (t = !0);
			}
			t || (S = `\n${n.indent}`);
		}
	} else (x === "" || x[0] === "\n") && (S = "");
	return g += S + x, n.inFlow ? b && r && r() : y && !b ? g += yr(g, n.indent, l(y)) : h && i && i(), g;
}
//#endregion
//#region node_modules/yaml/browser/dist/log.js
function Br(e, t) {
	(e === "debug" || e === "warn") && console.warn(t);
}
//#endregion
//#region node_modules/yaml/browser/dist/schema/yaml-1.1/merge.js
var Vr = "<<", Hr = {
	identify: (e) => e === Vr || typeof e == "symbol" && e.description === Vr,
	default: "key",
	tag: "tag:yaml.org,2002:merge",
	test: /^<<$/,
	resolve: () => Object.assign(new N(Symbol(Vr)), { addToJSMap: Wr }),
	stringify: () => Vr
}, Ur = (e, t) => (Hr.identify(t) || A(t) && (!t.type || t.type === N.PLAIN) && Hr.identify(t.value)) && e?.doc.schema.tags.some((e) => e.tag === Hr.tag && e.default);
function Wr(e, t, n) {
	let r = Kr(e, n);
	if (Hn(r)) for (let n of r.items) Gr(e, t, n);
	else if (Array.isArray(r)) for (let n of r) Gr(e, t, n);
	else Gr(e, t, r);
}
function Gr(e, t, n) {
	let r = Kr(e, n);
	if (!Vn(r)) throw Error("Merge sources must be maps or map aliases");
	let i = r.toJSON(null, e, Map);
	for (let [e, n] of i) t instanceof Map ? t.has(e) || t.set(e, n) : t instanceof Set ? t.add(e) : Object.prototype.hasOwnProperty.call(t, e) || Object.defineProperty(t, e, {
		value: n,
		writable: !0,
		enumerable: !0,
		configurable: !0
	});
	return t;
}
function Kr(e, t) {
	return e && zn(t) ? t.resolve(e.doc, e) : t;
}
//#endregion
//#region node_modules/yaml/browser/dist/nodes/addPairToJSMap.js
function qr(e, t, { key: n, value: r }) {
	if (M(n) && n.addToJSMap) n.addToJSMap(e, t, r);
	else if (Ur(e, n)) Wr(e, t, r);
	else {
		let i = or(n, "", e);
		if (t instanceof Map) t.set(i, or(r, i, e));
		else if (t instanceof Set) t.add(i);
		else {
			let a = Jr(n, i, e), o = or(r, a, e);
			a in t ? Object.defineProperty(t, a, {
				value: o,
				writable: !0,
				enumerable: !0,
				configurable: !0
			}) : t[a] = o;
		}
	}
	return t;
}
function Jr(e, t, n) {
	if (t === null) return "";
	if (typeof t != "object") return String(t);
	if (M(e) && n?.doc) {
		let t = Fr(n.doc, {});
		t.anchors = /* @__PURE__ */ new Set();
		for (let e of n.anchors.keys()) t.anchors.add(e.anchor);
		t.inFlow = !0, t.inStringifyKey = !0;
		let r = e.toString(t);
		if (!n.mapKeyWarned) {
			let e = JSON.stringify(r);
			e.length > 40 && (e = e.substring(0, 36) + "...\""), Br(n.doc.options.logLevel, `Keys with collection values will be stringified due to JS Object restrictions: ${e}. Set mapAsMap: true to use object keys.`), n.mapKeyWarned = !0;
		}
		return r;
	}
	return JSON.stringify(t);
}
//#endregion
//#region node_modules/yaml/browser/dist/nodes/Pair.js
function Yr(e, t, n) {
	return new Xr(pr(e, void 0, n), pr(t, void 0, n));
}
var Xr = class e {
	constructor(e, t = null) {
		Object.defineProperty(this, Rn, { value: Fn }), this.key = e, this.value = t;
	}
	clone(t) {
		let { key: n, value: r } = this;
		return M(n) && (n = n.clone(t)), M(r) && (r = r.clone(t)), new e(n, r);
	}
	toJSON(e, t) {
		return qr(t, t?.mapAsMap ? /* @__PURE__ */ new Map() : {}, this);
	}
	toString(e, t, n) {
		return e?.doc ? zr(this, e, t, n) : JSON.stringify(this);
	}
};
//#endregion
//#region node_modules/yaml/browser/dist/stringify/stringifyCollection.js
function Zr(e, t, n) {
	return (t.inFlow ?? e.flow ? $r : Qr)(e, t, n);
}
function Qr({ comment: e, items: t }, n, { blockItemPrefix: r, flowChars: i, itemIndent: a, onChompKeep: o, onComment: s }) {
	let { indent: c, options: { commentString: l } } = n, u = Object.assign({}, n, {
		indent: a,
		type: null
	}), d = !1, f = [];
	for (let e = 0; e < t.length; ++e) {
		let i = t[e], o = null;
		if (M(i)) !d && i.spaceBefore && f.push(""), ei(n, f, i.commentBefore, d), i.comment && (o = i.comment);
		else if (k(i)) {
			let e = M(i.key) ? i.key : null;
			e && (!d && e.spaceBefore && f.push(""), ei(n, f, e.commentBefore, d));
		}
		d = !1;
		let s = Rr(i, u, () => o = null, () => d = !0);
		o && (s += yr(s, a, l(o))), d && o && (d = !1), f.push(r + s);
	}
	let p;
	if (f.length === 0) p = i.start + i.end;
	else {
		p = f[0];
		for (let e = 1; e < f.length; ++e) {
			let t = f[e];
			p += t ? `\n${c}${t}` : "\n";
		}
	}
	return e ? (p += "\n" + vr(l(e), c), s && s()) : d && o && o(), p;
}
function $r({ items: e }, t, { flowChars: n, itemIndent: r }) {
	let { indent: i, indentStep: a, flowCollectionPadding: o, options: { commentString: s } } = t;
	r += a;
	let c = Object.assign({}, t, {
		indent: r,
		inFlow: !0,
		type: null
	}), l = !1, u = 0, d = [];
	for (let n = 0; n < e.length; ++n) {
		let i = e[n], a = null;
		if (M(i)) i.spaceBefore && d.push(""), ei(t, d, i.commentBefore, !1), i.comment && (a = i.comment);
		else if (k(i)) {
			let e = M(i.key) ? i.key : null;
			e && (e.spaceBefore && d.push(""), ei(t, d, e.commentBefore, !1), e.comment && (l = !0));
			let n = M(i.value) ? i.value : null;
			n ? (n.comment && (a = n.comment), n.commentBefore && (l = !0)) : i.value == null && e?.comment && (a = e.comment);
		}
		a && (l = !0);
		let o = Rr(i, c, () => a = null);
		l ||= d.length > u || o.includes("\n"), n < e.length - 1 ? o += "," : t.options.trailingComma && (t.options.lineWidth > 0 && (l ||= d.reduce((e, t) => e + t.length + 2, 2) + (o.length + 2) > t.options.lineWidth), l && (o += ",")), a && (o += yr(o, r, s(a))), d.push(o), u = d.length;
	}
	let { start: f, end: p } = n;
	if (d.length === 0) return f + p;
	if (!l) {
		let e = d.reduce((e, t) => e + t.length + 2, 2);
		l = t.options.lineWidth > 0 && e > t.options.lineWidth;
	}
	if (l) {
		let e = f;
		for (let t of d) e += t ? `\n${a}${i}${t}` : "\n";
		return `${e}\n${i}${p}`;
	}
	return `${f}${o}${d.join(" ")}${o}${p}`;
}
function ei({ indent: e, options: { commentString: t } }, n, r, i) {
	if (r && i && (r = r.replace(/^\n+/, "")), r) {
		let i = vr(t(r), e);
		n.push(i.trimStart());
	}
}
//#endregion
//#region node_modules/yaml/browser/dist/nodes/YAMLMap.js
function ti(e, t) {
	let n = A(t) ? t.value : t;
	for (let r of e) if (k(r) && (r.key === t || r.key === n || A(r.key) && r.key.value === n)) return r;
}
var ni = class extends gr {
	static get tagName() {
		return "tag:yaml.org,2002:map";
	}
	constructor(e) {
		super(Pn, e), this.items = [];
	}
	static from(e, t, n) {
		let { keepUndefined: r, replacer: i } = n, a = new this(e), o = (e, o) => {
			if (typeof i == "function") o = i.call(t, e, o);
			else if (Array.isArray(i) && !i.includes(e)) return;
			(o !== void 0 || r) && a.items.push(Yr(e, o, n));
		};
		if (t instanceof Map) for (let [e, n] of t) o(e, n);
		else if (t && typeof t == "object") for (let e of Object.keys(t)) o(e, t[e]);
		return typeof e.sortMapEntries == "function" && a.items.sort(e.sortMapEntries), a;
	}
	add(e, t) {
		let n;
		n = k(e) ? e : !e || typeof e != "object" || !("key" in e) ? new Xr(e, e?.value) : new Xr(e.key, e.value);
		let r = ti(this.items, n.key), i = this.schema?.sortMapEntries;
		if (r) {
			if (!t) throw Error(`Key ${n.key} already set`);
			A(r.value) && ur(n.value) ? r.value.value = n.value : r.value = n.value;
		} else if (i) {
			let e = this.items.findIndex((e) => i(n, e) < 0);
			e === -1 ? this.items.push(n) : this.items.splice(e, 0, n);
		} else this.items.push(n);
	}
	delete(e) {
		let t = ti(this.items, e);
		return t ? this.items.splice(this.items.indexOf(t), 1).length > 0 : !1;
	}
	get(e, t) {
		let n = ti(this.items, e)?.value;
		return (!t && A(n) ? n.value : n) ?? void 0;
	}
	has(e) {
		return !!ti(this.items, e);
	}
	set(e, t) {
		this.add(new Xr(e, t), !0);
	}
	toJSON(e, t, n) {
		let r = n ? new n() : t?.mapAsMap ? /* @__PURE__ */ new Map() : {};
		t?.onCreate && t.onCreate(r);
		for (let e of this.items) qr(t, r, e);
		return r;
	}
	toString(e, t, n) {
		if (!e) return JSON.stringify(this);
		for (let e of this.items) if (!k(e)) throw Error(`Map items must all be pairs; found ${JSON.stringify(e)} instead`);
		return !e.allNullValues && this.hasAllNullValues(!1) && (e = Object.assign({}, e, { allNullValues: !0 })), Zr(this, e, {
			blockItemPrefix: "",
			flowChars: {
				start: "{",
				end: "}"
			},
			itemIndent: e.indent || "",
			onChompKeep: n,
			onComment: t
		});
	}
}, ri = {
	collection: "map",
	default: !0,
	nodeClass: ni,
	tag: "tag:yaml.org,2002:map",
	resolve(e, t) {
		return Vn(e) || t("Expected a mapping for this tag"), e;
	},
	createNode: (e, t, n) => ni.from(e, t, n)
}, ii = class extends gr {
	static get tagName() {
		return "tag:yaml.org,2002:seq";
	}
	constructor(e) {
		super(Ln, e), this.items = [];
	}
	add(e) {
		this.items.push(e);
	}
	delete(e) {
		let t = ai(e);
		return typeof t == "number" && this.items.splice(t, 1).length > 0;
	}
	get(e, t) {
		let n = ai(e);
		if (typeof n != "number") return;
		let r = this.items[n];
		return !t && A(r) ? r.value : r;
	}
	has(e) {
		let t = ai(e);
		return typeof t == "number" && t < this.items.length;
	}
	set(e, t) {
		let n = ai(e);
		if (typeof n != "number") throw Error(`Expected a valid index, not ${e}.`);
		let r = this.items[n];
		A(r) && ur(t) ? r.value = t : this.items[n] = t;
	}
	toJSON(e, t) {
		let n = [];
		t?.onCreate && t.onCreate(n);
		let r = 0;
		for (let e of this.items) n.push(or(e, String(r++), t));
		return n;
	}
	toString(e, t, n) {
		return e ? Zr(this, e, {
			blockItemPrefix: "- ",
			flowChars: {
				start: "[",
				end: "]"
			},
			itemIndent: (e.indent || "") + "  ",
			onChompKeep: n,
			onComment: t
		}) : JSON.stringify(this);
	}
	static from(e, t, n) {
		let { replacer: r } = n, i = new this(e);
		if (t && Symbol.iterator in Object(t)) {
			let e = 0;
			for (let a of t) {
				if (typeof r == "function") {
					let n = t instanceof Set ? a : String(e++);
					a = r.call(t, n, a);
				}
				i.items.push(pr(a, void 0, n));
			}
		}
		return i;
	}
};
function ai(e) {
	let t = A(e) ? e.value : e;
	return t && typeof t == "string" && (t = Number(t)), typeof t == "number" && Number.isInteger(t) && t >= 0 ? t : null;
}
//#endregion
//#region node_modules/yaml/browser/dist/schema/common/seq.js
var oi = {
	collection: "seq",
	default: !0,
	nodeClass: ii,
	tag: "tag:yaml.org,2002:seq",
	resolve(e, t) {
		return Hn(e) || t("Expected a sequence for this tag"), e;
	},
	createNode: (e, t, n) => ii.from(e, t, n)
}, si = {
	identify: (e) => typeof e == "string",
	default: !0,
	tag: "tag:yaml.org,2002:str",
	resolve: (e) => e,
	stringify(e, t, n, r) {
		return t = Object.assign({ actualString: !0 }, t), Pr(e, t, n, r);
	}
}, ci = {
	identify: (e) => e == null,
	createNode: () => new N(null),
	default: !0,
	tag: "tag:yaml.org,2002:null",
	test: /^(?:~|[Nn]ull|NULL)?$/,
	resolve: () => new N(null),
	stringify: ({ source: e }, t) => typeof e == "string" && ci.test.test(e) ? e : t.options.nullStr
}, li = {
	identify: (e) => typeof e == "boolean",
	default: !0,
	tag: "tag:yaml.org,2002:bool",
	test: /^(?:[Tt]rue|TRUE|[Ff]alse|FALSE)$/,
	resolve: (e) => new N(e[0] === "t" || e[0] === "T"),
	stringify({ source: e, value: t }, n) {
		return e && li.test.test(e) && t === (e[0] === "t" || e[0] === "T") ? e : t ? n.options.trueStr : n.options.falseStr;
	}
};
//#endregion
//#region node_modules/yaml/browser/dist/stringify/stringifyNumber.js
function ui({ format: e, minFractionDigits: t, tag: n, value: r }) {
	if (typeof r == "bigint") return String(r);
	let i = typeof r == "number" ? r : Number(r);
	if (!isFinite(i)) return isNaN(i) ? ".nan" : i < 0 ? "-.inf" : ".inf";
	let a = Object.is(r, -0) ? "-0" : JSON.stringify(r);
	if (!e && t && (!n || n === "tag:yaml.org,2002:float") && /^-?\d/.test(a) && !a.includes("e")) {
		let e = a.indexOf(".");
		e < 0 && (e = a.length, a += ".");
		let n = t - (a.length - e - 1);
		for (; n-- > 0;) a += "0";
	}
	return a;
}
//#endregion
//#region node_modules/yaml/browser/dist/schema/core/float.js
var di = {
	identify: (e) => typeof e == "number",
	default: !0,
	tag: "tag:yaml.org,2002:float",
	test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
	resolve: (e) => e.slice(-3).toLowerCase() === "nan" ? NaN : e[0] === "-" ? -Infinity : Infinity,
	stringify: ui
}, fi = {
	identify: (e) => typeof e == "number",
	default: !0,
	tag: "tag:yaml.org,2002:float",
	format: "EXP",
	test: /^[-+]?(?:\.[0-9]+|[0-9]+(?:\.[0-9]*)?)[eE][-+]?[0-9]+$/,
	resolve: (e) => parseFloat(e),
	stringify(e) {
		let t = Number(e.value);
		return isFinite(t) ? t.toExponential() : ui(e);
	}
}, pi = {
	identify: (e) => typeof e == "number",
	default: !0,
	tag: "tag:yaml.org,2002:float",
	test: /^[-+]?(?:\.[0-9]+|[0-9]+\.[0-9]*)$/,
	resolve(e) {
		let t = new N(parseFloat(e)), n = e.indexOf(".");
		return n !== -1 && e[e.length - 1] === "0" && (t.minFractionDigits = e.length - n - 1), t;
	},
	stringify: ui
}, mi = (e) => typeof e == "bigint" || Number.isInteger(e), hi = (e, t, n, { intAsBigInt: r }) => r ? BigInt(e) : parseInt(e.substring(t), n);
function gi(e, t, n) {
	let { value: r } = e;
	return mi(r) && r >= 0 ? n + r.toString(t) : ui(e);
}
var _i = {
	identify: (e) => mi(e) && e >= 0,
	default: !0,
	tag: "tag:yaml.org,2002:int",
	format: "OCT",
	test: /^0o[0-7]+$/,
	resolve: (e, t, n) => hi(e, 2, 8, n),
	stringify: (e) => gi(e, 8, "0o")
}, vi = {
	identify: mi,
	default: !0,
	tag: "tag:yaml.org,2002:int",
	test: /^[-+]?[0-9]+$/,
	resolve: (e, t, n) => hi(e, 0, 10, n),
	stringify: ui
}, yi = {
	identify: (e) => mi(e) && e >= 0,
	default: !0,
	tag: "tag:yaml.org,2002:int",
	format: "HEX",
	test: /^0x[0-9a-fA-F]+$/,
	resolve: (e, t, n) => hi(e, 2, 16, n),
	stringify: (e) => gi(e, 16, "0x")
}, bi = [
	ri,
	oi,
	si,
	ci,
	li,
	_i,
	vi,
	yi,
	di,
	fi,
	pi
];
//#endregion
//#region node_modules/yaml/browser/dist/schema/json/schema.js
function xi(e) {
	return typeof e == "bigint" || Number.isInteger(e);
}
var Si = ({ value: e }) => JSON.stringify(e), Ci = [
	{
		identify: (e) => typeof e == "string",
		default: !0,
		tag: "tag:yaml.org,2002:str",
		resolve: (e) => e,
		stringify: Si
	},
	{
		identify: (e) => e == null,
		createNode: () => new N(null),
		default: !0,
		tag: "tag:yaml.org,2002:null",
		test: /^null$/,
		resolve: () => null,
		stringify: Si
	},
	{
		identify: (e) => typeof e == "boolean",
		default: !0,
		tag: "tag:yaml.org,2002:bool",
		test: /^true$|^false$/,
		resolve: (e) => e === "true",
		stringify: Si
	},
	{
		identify: xi,
		default: !0,
		tag: "tag:yaml.org,2002:int",
		test: /^-?(?:0|[1-9][0-9]*)$/,
		resolve: (e, t, { intAsBigInt: n }) => n ? BigInt(e) : parseInt(e, 10),
		stringify: ({ value: e }) => xi(e) ? e.toString() : JSON.stringify(e)
	},
	{
		identify: (e) => typeof e == "number",
		default: !0,
		tag: "tag:yaml.org,2002:float",
		test: /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]*)?(?:[eE][-+]?[0-9]+)?$/,
		resolve: (e) => parseFloat(e),
		stringify: Si
	}
], wi = [ri, oi].concat(Ci, {
	default: !0,
	tag: "",
	test: /^/,
	resolve(e, t) {
		return t(`Unresolved plain scalar ${JSON.stringify(e)}`), e;
	}
}), Ti = {
	identify: (e) => e instanceof Uint8Array,
	default: !1,
	tag: "tag:yaml.org,2002:binary",
	resolve(e, t) {
		if (typeof atob == "function") {
			let t = atob(e.replace(/[\n\r]/g, "")), n = new Uint8Array(t.length);
			for (let e = 0; e < t.length; ++e) n[e] = t.charCodeAt(e);
			return n;
		}
		return t("This environment does not support reading binary tags; either Buffer or atob is required"), e;
	},
	stringify({ comment: e, type: t, value: n }, r, i, a) {
		if (!n) return "";
		let o = n, s;
		if (typeof btoa == "function") {
			let e = "";
			for (let t = 0; t < o.length; ++t) e += String.fromCharCode(o[t]);
			s = btoa(e);
		} else throw Error("This environment does not support writing binary tags; either Buffer or btoa is required");
		if (t ??= N.BLOCK_LITERAL, t !== N.QUOTE_DOUBLE) {
			let e = Math.max(r.options.lineWidth - r.indent.length, r.options.minContentWidth), n = Math.ceil(s.length / e), i = Array(n);
			for (let t = 0, r = 0; t < n; ++t, r += e) i[t] = s.substr(r, e);
			s = i.join(t === N.BLOCK_LITERAL ? "\n" : " ");
		}
		return Pr({
			comment: e,
			type: t,
			value: s
		}, r, i, a);
	}
};
//#endregion
//#region node_modules/yaml/browser/dist/schema/yaml-1.1/pairs.js
function Ei(e, t) {
	if (Hn(e)) for (let n = 0; n < e.items.length; ++n) {
		let r = e.items[n];
		if (!k(r)) {
			if (Vn(r)) {
				r.items.length > 1 && t("Each pair must have its own sequence indicator");
				let e = r.items[0] || new Xr(new N(null));
				if (r.commentBefore && (e.key.commentBefore = e.key.commentBefore ? `${r.commentBefore}\n${e.key.commentBefore}` : r.commentBefore), r.comment) {
					let t = e.value ?? e.key;
					t.comment = t.comment ? `${r.comment}\n${t.comment}` : r.comment;
				}
				r = e;
			}
			e.items[n] = k(r) ? r : new Xr(r);
		}
	}
	else t("Expected a sequence for this tag");
	return e;
}
function Di(e, t, n) {
	let { replacer: r } = n, i = new ii(e);
	i.tag = "tag:yaml.org,2002:pairs";
	let a = 0;
	if (t && Symbol.iterator in Object(t)) for (let e of t) {
		typeof r == "function" && (e = r.call(t, String(a++), e));
		let o, s;
		if (Array.isArray(e)) {
			if (e.length === 2) o = e[0], s = e[1];
			else throw TypeError(`Expected [key, value] tuple: ${e}`);
		} else if (e && e instanceof Object) {
			let t = Object.keys(e);
			if (t.length === 1) o = t[0], s = e[o];
			else throw TypeError(`Expected tuple with one key, not ${t.length} keys`);
		} else o = e;
		i.items.push(Yr(o, s, n));
	}
	return i;
}
var Oi = {
	collection: "seq",
	default: !1,
	tag: "tag:yaml.org,2002:pairs",
	resolve: Ei,
	createNode: Di
}, ki = class e extends ii {
	constructor() {
		super(), this.add = ni.prototype.add.bind(this), this.delete = ni.prototype.delete.bind(this), this.get = ni.prototype.get.bind(this), this.has = ni.prototype.has.bind(this), this.set = ni.prototype.set.bind(this), this.tag = e.tag;
	}
	toJSON(e, t) {
		if (!t) return super.toJSON(e);
		let n = /* @__PURE__ */ new Map();
		t?.onCreate && t.onCreate(n);
		for (let e of this.items) {
			let r, i;
			if (k(e) ? (r = or(e.key, "", t), i = or(e.value, r, t)) : r = or(e, "", t), n.has(r)) throw Error("Ordered maps must not include duplicate keys");
			n.set(r, i);
		}
		return n;
	}
	static from(e, t, n) {
		let r = Di(e, t, n), i = new this();
		return i.items = r.items, i;
	}
};
ki.tag = "tag:yaml.org,2002:omap";
var Ai = {
	collection: "seq",
	identify: (e) => e instanceof Map,
	nodeClass: ki,
	default: !1,
	tag: "tag:yaml.org,2002:omap",
	resolve(e, t) {
		let n = Ei(e, t), r = [];
		for (let { key: e } of n.items) A(e) && (r.includes(e.value) ? t(`Ordered maps must not include duplicate keys: ${e.value}`) : r.push(e.value));
		return Object.assign(new ki(), n);
	},
	createNode: (e, t, n) => ki.from(e, t, n)
};
//#endregion
//#region node_modules/yaml/browser/dist/schema/yaml-1.1/bool.js
function ji({ value: e, source: t }, n) {
	return t && (e ? Mi : Ni).test.test(t) ? t : e ? n.options.trueStr : n.options.falseStr;
}
var Mi = {
	identify: (e) => e === !0,
	default: !0,
	tag: "tag:yaml.org,2002:bool",
	test: /^(?:Y|y|[Yy]es|YES|[Tt]rue|TRUE|[Oo]n|ON)$/,
	resolve: () => new N(!0),
	stringify: ji
}, Ni = {
	identify: (e) => e === !1,
	default: !0,
	tag: "tag:yaml.org,2002:bool",
	test: /^(?:N|n|[Nn]o|NO|[Ff]alse|FALSE|[Oo]ff|OFF)$/,
	resolve: () => new N(!1),
	stringify: ji
}, Pi = {
	identify: (e) => typeof e == "number",
	default: !0,
	tag: "tag:yaml.org,2002:float",
	test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
	resolve: (e) => e.slice(-3).toLowerCase() === "nan" ? NaN : e[0] === "-" ? -Infinity : Infinity,
	stringify: ui
}, Fi = {
	identify: (e) => typeof e == "number",
	default: !0,
	tag: "tag:yaml.org,2002:float",
	format: "EXP",
	test: /^[-+]?(?:[0-9][0-9_]*)?(?:\.[0-9_]*)?[eE][-+]?[0-9]+$/,
	resolve: (e) => parseFloat(e.replace(/_/g, "")),
	stringify(e) {
		let t = Number(e.value);
		return isFinite(t) ? t.toExponential() : ui(e);
	}
}, Ii = {
	identify: (e) => typeof e == "number",
	default: !0,
	tag: "tag:yaml.org,2002:float",
	test: /^[-+]?(?:[0-9][0-9_]*)?\.[0-9_]*$/,
	resolve(e) {
		let t = new N(parseFloat(e.replace(/_/g, ""))), n = e.indexOf(".");
		if (n !== -1) {
			let r = e.substring(n + 1).replace(/_/g, "");
			r[r.length - 1] === "0" && (t.minFractionDigits = r.length);
		}
		return t;
	},
	stringify: ui
}, Li = (e) => typeof e == "bigint" || Number.isInteger(e);
function Ri(e, t, n, { intAsBigInt: r }) {
	let i = e[0];
	if ((i === "-" || i === "+") && (t += 1), e = e.substring(t).replace(/_/g, ""), r) {
		switch (n) {
			case 2:
				e = `0b${e}`;
				break;
			case 8:
				e = `0o${e}`;
				break;
			case 16: e = `0x${e}`;
		}
		let t = BigInt(e);
		return i === "-" ? BigInt(-1) * t : t;
	}
	let a = parseInt(e, n);
	return i === "-" ? -1 * a : a;
}
function zi(e, t, n) {
	let { value: r } = e;
	if (Li(r)) {
		let e = r.toString(t);
		return r < 0 ? "-" + n + e.substr(1) : n + e;
	}
	return ui(e);
}
var Bi = {
	identify: Li,
	default: !0,
	tag: "tag:yaml.org,2002:int",
	format: "BIN",
	test: /^[-+]?0b[0-1_]+$/,
	resolve: (e, t, n) => Ri(e, 2, 2, n),
	stringify: (e) => zi(e, 2, "0b")
}, Vi = {
	identify: Li,
	default: !0,
	tag: "tag:yaml.org,2002:int",
	format: "OCT",
	test: /^[-+]?0[0-7_]+$/,
	resolve: (e, t, n) => Ri(e, 1, 8, n),
	stringify: (e) => zi(e, 8, "0")
}, Hi = {
	identify: Li,
	default: !0,
	tag: "tag:yaml.org,2002:int",
	test: /^[-+]?[0-9][0-9_]*$/,
	resolve: (e, t, n) => Ri(e, 0, 10, n),
	stringify: ui
}, Ui = {
	identify: Li,
	default: !0,
	tag: "tag:yaml.org,2002:int",
	format: "HEX",
	test: /^[-+]?0x[0-9a-fA-F_]+$/,
	resolve: (e, t, n) => Ri(e, 2, 16, n),
	stringify: (e) => zi(e, 16, "0x")
}, Wi = class e extends ni {
	constructor(t) {
		super(t), this.tag = e.tag;
	}
	add(e) {
		let t;
		t = k(e) ? e : e && typeof e == "object" && "key" in e && "value" in e && e.value === null ? new Xr(e.key, null) : new Xr(e, null), ti(this.items, t.key) || this.items.push(t);
	}
	get(e, t) {
		let n = ti(this.items, e);
		return !t && k(n) ? A(n.key) ? n.key.value : n.key : n;
	}
	set(e, t) {
		if (typeof t != "boolean") throw Error(`Expected boolean value for set(key, value) in a YAML set, not ${typeof t}`);
		let n = ti(this.items, e);
		n && !t ? this.items.splice(this.items.indexOf(n), 1) : !n && t && this.items.push(new Xr(e));
	}
	toJSON(e, t) {
		return super.toJSON(e, t, Set);
	}
	toString(e, t, n) {
		if (!e) return JSON.stringify(this);
		if (this.hasAllNullValues(!0)) return super.toString(Object.assign({}, e, { allNullValues: !0 }), t, n);
		throw Error("Set items must all have null values");
	}
	static from(e, t, n) {
		let { replacer: r } = n, i = new this(e);
		if (t && Symbol.iterator in Object(t)) for (let e of t) typeof r == "function" && (e = r.call(t, e, e)), i.items.push(Yr(e, null, n));
		return i;
	}
};
Wi.tag = "tag:yaml.org,2002:set";
var Gi = {
	collection: "map",
	identify: (e) => e instanceof Set,
	nodeClass: Wi,
	default: !1,
	tag: "tag:yaml.org,2002:set",
	createNode: (e, t, n) => Wi.from(e, t, n),
	resolve(e, t) {
		if (Vn(e)) {
			if (e.hasAllNullValues(!0)) return Object.assign(new Wi(), e);
			t("Set items must all have null values");
		} else t("Expected a mapping for this tag");
		return e;
	}
};
//#endregion
//#region node_modules/yaml/browser/dist/schema/yaml-1.1/timestamp.js
function Ki(e, t) {
	let n = e[0], r = n === "-" || n === "+" ? e.substring(1) : e, i = (e) => t ? BigInt(e) : Number(e), a = r.replace(/_/g, "").split(":").reduce((e, t) => e * i(60) + i(t), i(0));
	return n === "-" ? i(-1) * a : a;
}
function qi(e) {
	let { value: t } = e, n = (e) => e;
	if (typeof t == "bigint") n = (e) => BigInt(e);
	else if (isNaN(t) || !isFinite(t)) return ui(e);
	let r = "";
	t < 0 && (r = "-", t *= n(-1));
	let i = n(60), a = [t % i];
	return t < 60 ? a.unshift(0) : (t = (t - a[0]) / i, a.unshift(t % i), t >= 60 && (t = (t - a[0]) / i, a.unshift(t))), r + a.map((e) => String(e).padStart(2, "0")).join(":").replace(/000000\d*$/, "");
}
var Ji = {
	identify: (e) => typeof e == "bigint" || Number.isInteger(e),
	default: !0,
	tag: "tag:yaml.org,2002:int",
	format: "TIME",
	test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+$/,
	resolve: (e, t, { intAsBigInt: n }) => Ki(e, n),
	stringify: qi
}, Yi = {
	identify: (e) => typeof e == "number",
	default: !0,
	tag: "tag:yaml.org,2002:float",
	format: "TIME",
	test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+\.[0-9_]*$/,
	resolve: (e) => Ki(e, !1),
	stringify: qi
}, Xi = {
	identify: (e) => e instanceof Date,
	default: !0,
	tag: "tag:yaml.org,2002:timestamp",
	test: RegExp("^([0-9]{4})-([0-9]{1,2})-([0-9]{1,2})(?:(?:t|T|[ \\t]+)([0-9]{1,2}):([0-9]{1,2}):([0-9]{1,2}(\\.[0-9]+)?)(?:[ \\t]*(Z|[-+][012]?[0-9](?::[0-9]{2})?))?)?$"),
	resolve(e) {
		let t = e.match(Xi.test);
		if (!t) throw Error("!!timestamp expects a date, starting with yyyy-mm-dd");
		let [, n, r, i, a, o, s] = t.map(Number), c = t[7] ? Number((t[7] + "00").substr(1, 3)) : 0, l = Date.UTC(n, r - 1, i, a || 0, o || 0, s || 0, c), u = t[8];
		if (u && u !== "Z") {
			let e = Ki(u, !1);
			Math.abs(e) < 30 && (e *= 60), l -= 6e4 * e;
		}
		return new Date(l);
	},
	stringify: ({ value: e }) => e?.toISOString().replace(/(T00:00:00)?\.000Z$/, "") ?? ""
}, Zi = [
	ri,
	oi,
	si,
	ci,
	Mi,
	Ni,
	Bi,
	Vi,
	Hi,
	Ui,
	Pi,
	Fi,
	Ii,
	Ti,
	Hr,
	Ai,
	Oi,
	Gi,
	Ji,
	Yi,
	Xi
], Qi = /* @__PURE__ */ new Map([
	["core", bi],
	["failsafe", [
		ri,
		oi,
		si
	]],
	["json", wi],
	["yaml11", Zi],
	["yaml-1.1", Zi]
]), $i = {
	binary: Ti,
	bool: li,
	float: pi,
	floatExp: fi,
	floatNaN: di,
	floatTime: Yi,
	int: vi,
	intHex: yi,
	intOct: _i,
	intTime: Ji,
	map: ri,
	merge: Hr,
	null: ci,
	omap: Ai,
	pairs: Oi,
	seq: oi,
	set: Gi,
	timestamp: Xi
}, ea = {
	"tag:yaml.org,2002:binary": Ti,
	"tag:yaml.org,2002:merge": Hr,
	"tag:yaml.org,2002:omap": Ai,
	"tag:yaml.org,2002:pairs": Oi,
	"tag:yaml.org,2002:set": Gi,
	"tag:yaml.org,2002:timestamp": Xi
};
function ta(e, t, n) {
	let r = Qi.get(t);
	if (r && !e) return n && !r.includes(Hr) ? r.concat(Hr) : r.slice();
	let i = r;
	if (!i) {
		if (Array.isArray(e)) i = [];
		else {
			let e = Array.from(Qi.keys()).filter((e) => e !== "yaml11").map((e) => JSON.stringify(e)).join(", ");
			throw Error(`Unknown schema "${t}"; use one of ${e} or define customTags array`);
		}
	}
	if (Array.isArray(e)) for (let t of e) i = i.concat(t);
	else typeof e == "function" && (i = e(i.slice()));
	return n && (i = i.concat(Hr)), i.reduce((e, t) => {
		let n = typeof t == "string" ? $i[t] : t;
		if (!n) {
			let e = JSON.stringify(t), n = Object.keys($i).map((e) => JSON.stringify(e)).join(", ");
			throw Error(`Unknown custom tag ${e}; use one of ${n}`);
		}
		return e.includes(n) || e.push(n), e;
	}, []);
}
//#endregion
//#region node_modules/yaml/browser/dist/schema/Schema.js
var na = (e, t) => e.key < t.key ? -1 : +(e.key > t.key), ra = class e {
	constructor({ compat: e, customTags: t, merge: n, resolveKnownTags: r, schema: i, sortMapEntries: a, toStringDefaults: o }) {
		this.compat = Array.isArray(e) ? ta(e, "compat") : e ? ta(null, e) : null, this.name = typeof i == "string" && i || "core", this.knownTags = r ? ea : {}, this.tags = ta(t, this.name, n), this.toStringOptions = o ?? null, Object.defineProperty(this, Pn, { value: ri }), Object.defineProperty(this, In, { value: si }), Object.defineProperty(this, Ln, { value: oi }), this.sortMapEntries = typeof a == "function" ? a : a === !0 ? na : null;
	}
	clone() {
		let t = Object.create(e.prototype, Object.getOwnPropertyDescriptors(this));
		return t.tags = this.tags.slice(), t;
	}
};
//#endregion
//#region node_modules/yaml/browser/dist/stringify/stringifyDocument.js
function ia(e, t) {
	let n = [], r = t.directives === !0;
	if (t.directives !== !1 && e.directives) {
		let t = e.directives.toString(e);
		t ? (n.push(t), r = !0) : e.directives.docStart && (r = !0);
	}
	r && n.push("---");
	let i = Fr(e, t), { commentString: a } = i.options;
	if (e.commentBefore) {
		n.length !== 1 && n.unshift("");
		let t = a(e.commentBefore);
		n.unshift(vr(t, ""));
	}
	let o = !1, s = null;
	if (e.contents) {
		if (M(e.contents)) {
			if (e.contents.spaceBefore && r && n.push(""), e.contents.commentBefore) {
				let t = a(e.contents.commentBefore);
				n.push(vr(t, ""));
			}
			i.forceBlockIndent = !!e.comment, s = e.contents.comment;
		}
		let t = s ? void 0 : () => o = !0, c = Rr(e.contents, i, () => s = null, t);
		s && (c += yr(c, "", a(s))), (c[0] === "|" || c[0] === ">") && n[n.length - 1] === "---" ? n[n.length - 1] = `--- ${c}` : n.push(c);
	} else n.push(Rr(e.contents, i));
	if (e.directives?.docEnd) {
		if (e.comment) {
			let t = a(e.comment);
			t.includes("\n") ? (n.push("..."), n.push(vr(t, ""))) : n.push(`... ${t}`);
		} else n.push("...");
	} else {
		let t = e.comment;
		t && o && (t = t.replace(/^\n+/, "")), t && ((!o || s) && n[n.length - 1] !== "" && n.push(""), n.push(vr(a(t), "")));
	}
	return n.join("\n") + "\n";
}
//#endregion
//#region node_modules/yaml/browser/dist/doc/Document.js
var aa = class e {
	constructor(e, t, n) {
		this.commentBefore = null, this.comment = null, this.errors = [], this.warnings = [], Object.defineProperty(this, Rn, { value: Nn });
		let r = null;
		typeof t == "function" || Array.isArray(t) ? r = t : n === void 0 && t && (n = t, t = void 0);
		let i = Object.assign({
			intAsBigInt: !1,
			keepSourceTokens: !1,
			logLevel: "warn",
			prettyErrors: !0,
			strict: !0,
			stringKeys: !1,
			uniqueKeys: !0,
			version: "1.2"
		}, n);
		this.options = i;
		let { version: a } = i;
		n?._directives ? (this.directives = n._directives.atDocument(), this.directives.yaml.explicit && (a = this.directives.yaml.version)) : this.directives = new er({ version: a }), this.setSchema(a, n), this.contents = e === void 0 ? null : this.createNode(e, r, n);
	}
	clone() {
		let t = Object.create(e.prototype, { [Rn]: { value: Nn } });
		return t.commentBefore = this.commentBefore, t.comment = this.comment, t.errors = this.errors.slice(), t.warnings = this.warnings.slice(), t.options = Object.assign({}, this.options), this.directives && (t.directives = this.directives.clone()), t.schema = this.schema.clone(), t.contents = M(this.contents) ? this.contents.clone(t.schema) : this.contents, this.range && (t.range = this.range.slice()), t;
	}
	add(e) {
		oa(this.contents) && this.contents.add(e);
	}
	addIn(e, t) {
		oa(this.contents) && this.contents.addIn(e, t);
	}
	createAlias(e, t) {
		if (!e.anchor) {
			let n = nr(this);
			e.anchor = !t || n.has(t) ? rr(t || "a", n) : t;
		}
		return new cr(e.anchor);
	}
	createNode(e, t, n) {
		let r;
		if (typeof t == "function") e = t.call({ "": e }, "", e), r = t;
		else if (Array.isArray(t)) {
			let e = t.filter((e) => typeof e == "number" || e instanceof String || e instanceof Number).map(String);
			e.length > 0 && (t = t.concat(e)), r = t;
		} else n === void 0 && t && (n = t, t = void 0);
		let { aliasDuplicateObjects: i, anchorPrefix: a, flow: o, keepUndefined: s, onTagObj: c, tag: l } = n ?? {}, { onAnchor: u, setAnchors: d, sourceObjects: f } = ir(this, a || "a"), p = {
			aliasDuplicateObjects: i ?? !0,
			keepUndefined: s ?? !1,
			onAnchor: u,
			onTagObj: c,
			replacer: r,
			schema: this.schema,
			sourceObjects: f
		}, m = pr(e, l, p);
		return o && j(m) && (m.flow = !0), d(), m;
	}
	createPair(e, t, n = {}) {
		return new Xr(this.createNode(e, null, n), this.createNode(t, null, n));
	}
	delete(e) {
		return oa(this.contents) ? this.contents.delete(e) : !1;
	}
	deleteIn(e) {
		return hr(e) ? this.contents != null && (this.contents = null, !0) : oa(this.contents) ? this.contents.deleteIn(e) : !1;
	}
	get(e, t) {
		return j(this.contents) ? this.contents.get(e, t) : void 0;
	}
	getIn(e, t) {
		return hr(e) ? !t && A(this.contents) ? this.contents.value : this.contents : j(this.contents) ? this.contents.getIn(e, t) : void 0;
	}
	has(e) {
		return j(this.contents) ? this.contents.has(e) : !1;
	}
	hasIn(e) {
		return hr(e) ? this.contents !== void 0 : j(this.contents) ? this.contents.hasIn(e) : !1;
	}
	set(e, t) {
		this.contents == null ? this.contents = mr(this.schema, [e], t) : oa(this.contents) && this.contents.set(e, t);
	}
	setIn(e, t) {
		hr(e) ? this.contents = t : this.contents == null ? this.contents = mr(this.schema, Array.from(e), t) : oa(this.contents) && this.contents.setIn(e, t);
	}
	setSchema(e, t = {}) {
		typeof e == "number" && (e = String(e));
		let n;
		switch (e) {
			case "1.1":
				this.directives ? this.directives.yaml.version = "1.1" : this.directives = new er({ version: "1.1" }), n = {
					resolveKnownTags: !1,
					schema: "yaml-1.1"
				};
				break;
			case "1.2":
			case "next":
				this.directives ? this.directives.yaml.version = e : this.directives = new er({ version: e }), n = {
					resolveKnownTags: !0,
					schema: "core"
				};
				break;
			case null:
				this.directives && delete this.directives, n = null;
				break;
			default: {
				let t = JSON.stringify(e);
				throw Error(`Expected '1.1', '1.2' or null as first argument, but found: ${t}`);
			}
		}
		if (t.schema instanceof Object) this.schema = t.schema;
		else if (n) this.schema = new ra(Object.assign(n, t));
		else throw Error("With a null YAML version, the { schema: Schema } option is required");
	}
	toJS({ json: e, jsonArg: t, mapAsMap: n, maxAliasCount: r, onAnchor: i, reviver: a } = {}) {
		let o = {
			anchors: /* @__PURE__ */ new Map(),
			doc: this,
			keep: !e,
			mapAsMap: n === !0,
			mapKeyWarned: !1,
			maxAliasCount: typeof r == "number" ? r : 100
		}, s = or(this.contents, t ?? "", o);
		if (typeof i == "function") for (let { count: e, res: t } of o.anchors.values()) i(t, e);
		return typeof a == "function" ? ar(a, { "": s }, "", s) : s;
	}
	toJSON(e, t) {
		return this.toJS({
			json: !0,
			jsonArg: e,
			mapAsMap: !1,
			onAnchor: t
		});
	}
	toString(e = {}) {
		if (this.errors.length > 0) throw Error("Document with errors cannot be stringified");
		if ("indent" in e && (!Number.isInteger(e.indent) || Number(e.indent) <= 0)) {
			let t = JSON.stringify(e.indent);
			throw Error(`"indent" option must be a positive integer, not ${t}`);
		}
		return ia(this, e);
	}
};
function oa(e) {
	if (j(e)) return !0;
	throw Error("Expected a YAML collection as document contents");
}
//#endregion
//#region node_modules/yaml/browser/dist/errors.js
var sa = class extends Error {
	constructor(e, t, n, r) {
		super(), this.name = e, this.code = n, this.message = r, this.pos = t;
	}
}, ca = class extends sa {
	constructor(e, t, n) {
		super("YAMLParseError", e, t, n);
	}
}, la = class extends sa {
	constructor(e, t, n) {
		super("YAMLWarning", e, t, n);
	}
}, ua = (e, t) => (n) => {
	if (n.pos[0] === -1) return;
	n.linePos = n.pos.map((e) => t.linePos(e));
	let { line: r, col: i } = n.linePos[0];
	n.message += ` at line ${r}, column ${i}`;
	let a = i - 1, o = e.substring(t.lineStarts[r - 1], t.lineStarts[r]).replace(/[\n\r]+$/, "");
	if (a >= 60 && o.length > 80) {
		let e = Math.min(a - 39, o.length - 79);
		o = "…" + o.substring(e), a -= e - 1;
	}
	if (o.length > 80 && (o = o.substring(0, 79) + "…"), r > 1 && /^ *$/.test(o.substring(0, a))) {
		let n = e.substring(t.lineStarts[r - 2], t.lineStarts[r - 1]);
		n.length > 80 && (n = n.substring(0, 79) + "…\n"), o = n + o;
	}
	if (/[^ ]/.test(o)) {
		let e = 1, t = n.linePos[1];
		t?.line === r && t.col > i && (e = Math.max(1, Math.min(t.col - i, 80 - a)));
		let s = " ".repeat(a) + "^".repeat(e);
		n.message += `:\n\n${o}\n${s}\n`;
	}
};
//#endregion
//#region node_modules/yaml/browser/dist/compose/resolve-props.js
function da(e, { flow: t, indicator: n, next: r, offset: i, onError: a, parentIndent: o, startOnNewline: s }) {
	let c = !1, l = s, u = s, d = "", f = "", p = !1, m = !1, h = null, g = null, _ = null, v = null, y = null, b = null, x = null;
	for (let i of e) switch (m &&= (i.type !== "space" && i.type !== "newline" && i.type !== "comma" && a(i.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space"), !1), h &&= (l && i.type !== "comment" && i.type !== "newline" && a(h, "TAB_AS_INDENT", "Tabs are not allowed as indentation"), null), i.type) {
		case "space":
			!t && (n !== "doc-start" || r?.type !== "flow-collection") && i.source.includes("	") && (h = i), u = !0;
			break;
		case "comment": {
			u || a(i, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
			let e = i.source.substring(1) || " ";
			d ? d += f + e : d = e, f = "", l = !1;
			break;
		}
		case "newline":
			l ? d ? d += i.source : (!b || n !== "seq-item-ind") && (c = !0) : f += i.source, l = !0, p = !0, (g || _) && (v = i), u = !0;
			break;
		case "anchor":
			g && a(i, "MULTIPLE_ANCHORS", "A node can have at most one anchor"), i.source.endsWith(":") && a(i.offset + i.source.length - 1, "BAD_ALIAS", "Anchor ending in : is ambiguous", !0), g = i, x ??= i.offset, l = !1, u = !1, m = !0;
			break;
		case "tag":
			_ && a(i, "MULTIPLE_TAGS", "A node can have at most one tag"), _ = i, x ??= i.offset, l = !1, u = !1, m = !0;
			break;
		case n:
			(g || _) && a(i, "BAD_PROP_ORDER", `Anchors and tags must be after the ${i.source} indicator`), b && a(i, "UNEXPECTED_TOKEN", `Unexpected ${i.source} in ${t ?? "collection"}`), b = i, l = n === "seq-item-ind" || n === "explicit-key-ind", u = !1;
			break;
		case "comma": if (t) {
			y && a(i, "UNEXPECTED_TOKEN", `Unexpected , in ${t}`), y = i, l = !1, u = !1;
			break;
		}
		default: a(i, "UNEXPECTED_TOKEN", `Unexpected ${i.type} token`), l = !1, u = !1;
	}
	let S = e[e.length - 1], ee = S ? S.offset + S.source.length : i;
	return m && r && r.type !== "space" && r.type !== "newline" && r.type !== "comma" && (r.type !== "scalar" || r.source !== "") && a(r.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space"), h && (l && h.indent <= o || r?.type === "block-map" || r?.type === "block-seq") && a(h, "TAB_AS_INDENT", "Tabs are not allowed as indentation"), {
		comma: y,
		found: b,
		spaceBefore: c,
		comment: d,
		hasNewline: p,
		anchor: g,
		tag: _,
		newlineAfterProp: v,
		end: ee,
		start: x ?? ee
	};
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/util-contains-newline.js
function fa(e) {
	if (!e) return null;
	switch (e.type) {
		case "alias":
		case "scalar":
		case "double-quoted-scalar":
		case "single-quoted-scalar":
			if (e.source.includes("\n")) return !0;
			if (e.end) {
				for (let t of e.end) if (t.type === "newline") return !0;
			}
			return !1;
		case "flow-collection":
			for (let t of e.items) {
				for (let e of t.start) if (e.type === "newline") return !0;
				if (t.sep) {
					for (let e of t.sep) if (e.type === "newline") return !0;
				}
				if (fa(t.key) || fa(t.value)) return !0;
			}
			return !1;
		default: return !0;
	}
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/util-flow-indent-check.js
function pa(e, t, n) {
	if (t?.type === "flow-collection") {
		let r = t.end[0];
		r.indent === e && (r.source === "]" || r.source === "}") && fa(t) && n(r, "BAD_INDENT", "Flow end indicator should be more indented than parent", !0);
	}
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/util-map-includes.js
function ma(e, t, n) {
	let { uniqueKeys: r } = e.options;
	if (r === !1) return !1;
	let i = typeof r == "function" ? r : (e, t) => e === t || A(e) && A(t) && e.value === t.value;
	return t.some((e) => i(e.key, n));
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/resolve-block-map.js
var ha = "All mapping items must start at the same column";
function ga({ composeNode: e, composeEmptyNode: t }, n, r, i, a) {
	let o = new ((a?.nodeClass) ?? ni)(n.schema);
	n.atRoot &&= !1;
	let s = r.offset, c = null;
	for (let a of r.items) {
		let { start: l, key: u, sep: d, value: f } = a, p = da(l, {
			indicator: "explicit-key-ind",
			next: u ?? d?.[0],
			offset: s,
			onError: i,
			parentIndent: r.indent,
			startOnNewline: !0
		}), m = !p.found;
		if (m) {
			if (u && (u.type === "block-seq" ? i(s, "BLOCK_AS_IMPLICIT_KEY", "A block sequence may not be used as an implicit map key") : "indent" in u && u.indent !== r.indent && i(s, "BAD_INDENT", ha)), !p.anchor && !p.tag && !d) {
				c = p.end, p.comment && (o.comment ? o.comment += "\n" + p.comment : o.comment = p.comment);
				continue;
			}
			(p.newlineAfterProp || fa(u)) && i(u ?? l[l.length - 1], "MULTILINE_IMPLICIT_KEY", "Implicit keys need to be on a single line");
		} else p.found?.indent !== r.indent && i(s, "BAD_INDENT", ha);
		n.atKey = !0;
		let h = p.end, g = u ? e(n, u, p, i) : t(n, h, l, null, p, i);
		n.schema.compat && pa(r.indent, u, i), n.atKey = !1, ma(n, o.items, g) && i(h, "DUPLICATE_KEY", "Map keys must be unique");
		let _ = da(d ?? [], {
			indicator: "map-value-ind",
			next: f,
			offset: g.range[2],
			onError: i,
			parentIndent: r.indent,
			startOnNewline: !u || u.type === "block-scalar"
		});
		if (s = _.end, _.found) {
			m && (f?.type === "block-map" && !_.hasNewline && i(s, "BLOCK_AS_IMPLICIT_KEY", "Nested mappings are not allowed in compact mappings"), n.options.strict && p.start < _.found.offset - 1024 && i(g.range, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit block mapping key"));
			let c = f ? e(n, f, _, i) : t(n, s, d, null, _, i);
			n.schema.compat && pa(r.indent, f, i), s = c.range[2];
			let l = new Xr(g, c);
			n.options.keepSourceTokens && (l.srcToken = a), o.items.push(l);
		} else {
			m && i(g.range, "MISSING_CHAR", "Implicit map keys need to be followed by map values"), _.comment && (g.comment ? g.comment += "\n" + _.comment : g.comment = _.comment);
			let e = new Xr(g);
			n.options.keepSourceTokens && (e.srcToken = a), o.items.push(e);
		}
	}
	return c && c < s && i(c, "IMPOSSIBLE", "Map comment with trailing content"), o.range = [
		r.offset,
		s,
		c ?? s
	], o;
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/resolve-block-seq.js
function _a({ composeNode: e, composeEmptyNode: t }, n, r, i, a) {
	let o = new ((a?.nodeClass) ?? ii)(n.schema);
	n.atRoot &&= !1, n.atKey &&= !1;
	let s = r.offset, c = null;
	for (let { start: a, value: l } of r.items) {
		let u = da(a, {
			indicator: "seq-item-ind",
			next: l,
			offset: s,
			onError: i,
			parentIndent: r.indent,
			startOnNewline: !0
		});
		if (!u.found) {
			if (u.anchor || u.tag || l) l?.type === "block-seq" ? i(u.end, "BAD_INDENT", "All sequence items must start at the same column") : i(s, "MISSING_CHAR", "Sequence item without - indicator");
			else {
				c = u.end, u.comment && (o.comment = u.comment);
				continue;
			}
		}
		let d = l ? e(n, l, u, i) : t(n, u.end, a, null, u, i);
		n.schema.compat && pa(r.indent, l, i), s = d.range[2], o.items.push(d);
	}
	return o.range = [
		r.offset,
		s,
		c ?? s
	], o;
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/resolve-end.js
function va(e, t, n, r) {
	let i = "";
	if (e) {
		let a = !1, o = "";
		for (let s of e) {
			let { source: e, type: c } = s;
			switch (c) {
				case "space":
					a = !0;
					break;
				case "comment": {
					n && !a && r(s, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
					let t = e.substring(1) || " ";
					i ? i += o + t : i = t, o = "";
					break;
				}
				case "newline":
					i && (o += e), a = !0;
					break;
				default: r(s, "UNEXPECTED_TOKEN", `Unexpected ${c} at node end`);
			}
			t += e.length;
		}
	}
	return {
		comment: i,
		offset: t
	};
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/resolve-flow-collection.js
var ya = "Block collections are not allowed within flow collections", ba = (e) => e && (e.type === "block-map" || e.type === "block-seq");
function xa({ composeNode: e, composeEmptyNode: t }, n, r, i, a) {
	let o = r.start.source === "{", s = o ? "flow map" : "flow sequence", c = new ((a?.nodeClass) ?? (o ? ni : ii))(n.schema);
	c.flow = !0;
	let l = n.atRoot;
	l && (n.atRoot = !1), n.atKey &&= !1;
	let u = r.offset + r.start.source.length;
	for (let a = 0; a < r.items.length; ++a) {
		let l = r.items[a], { start: d, key: f, sep: p, value: m } = l, h = da(d, {
			flow: s,
			indicator: "explicit-key-ind",
			next: f ?? p?.[0],
			offset: u,
			onError: i,
			parentIndent: r.indent,
			startOnNewline: !1
		});
		if (!h.found) {
			if (!h.anchor && !h.tag && !p && !m) {
				a === 0 && h.comma ? i(h.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${s}`) : a < r.items.length - 1 && i(h.start, "UNEXPECTED_TOKEN", `Unexpected empty item in ${s}`), h.comment && (c.comment ? c.comment += "\n" + h.comment : c.comment = h.comment), u = h.end;
				continue;
			}
			!o && n.options.strict && fa(f) && i(f, "MULTILINE_IMPLICIT_KEY", "Implicit keys of flow sequence pairs need to be on a single line");
		}
		if (a === 0) h.comma && i(h.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${s}`);
		else if (h.comma || i(h.start, "MISSING_CHAR", `Missing , between ${s} items`), h.comment) {
			let e = "";
			loop: for (let t of d) switch (t.type) {
				case "comma":
				case "space": break;
				case "comment":
					e = t.source.substring(1);
					break loop;
				default: break loop;
			}
			if (e) {
				let t = c.items[c.items.length - 1];
				k(t) && (t = t.value ?? t.key), t.comment ? t.comment += "\n" + e : t.comment = e, h.comment = h.comment.substring(e.length + 1);
			}
		}
		if (!o && !p && !h.found) {
			let r = m ? e(n, m, h, i) : t(n, h.end, p, null, h, i);
			c.items.push(r), u = r.range[2], ba(m) && i(r.range, "BLOCK_IN_FLOW", ya);
		} else {
			n.atKey = !0;
			let a = h.end, g = f ? e(n, f, h, i) : t(n, a, d, null, h, i);
			ba(f) && i(g.range, "BLOCK_IN_FLOW", ya), n.atKey = !1;
			let _ = da(p ?? [], {
				flow: s,
				indicator: "map-value-ind",
				next: m,
				offset: g.range[2],
				onError: i,
				parentIndent: r.indent,
				startOnNewline: !1
			});
			if (_.found) {
				if (!o && !h.found && n.options.strict) {
					if (p) for (let e of p) {
						if (e === _.found) break;
						if (e.type === "newline") {
							i(e, "MULTILINE_IMPLICIT_KEY", "Implicit keys of flow sequence pairs need to be on a single line");
							break;
						}
					}
					h.start < _.found.offset - 1024 && i(_.found, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit flow sequence key");
				}
			} else m && ("source" in m && m.source?.[0] === ":" ? i(m, "MISSING_CHAR", `Missing space after : in ${s}`) : i(_.start, "MISSING_CHAR", `Missing , or : between ${s} items`));
			let v = m ? e(n, m, _, i) : _.found ? t(n, _.end, p, null, _, i) : null;
			v ? ba(m) && i(v.range, "BLOCK_IN_FLOW", ya) : _.comment && (g.comment ? g.comment += "\n" + _.comment : g.comment = _.comment);
			let y = new Xr(g, v);
			if (n.options.keepSourceTokens && (y.srcToken = l), o) {
				let e = c;
				ma(n, e.items, g) && i(a, "DUPLICATE_KEY", "Map keys must be unique"), e.items.push(y);
			} else {
				let e = new ni(n.schema);
				e.flow = !0, e.items.push(y);
				let t = (v ?? g).range;
				e.range = [
					g.range[0],
					t[1],
					t[2]
				], c.items.push(e);
			}
			u = v ? v.range[2] : _.end;
		}
	}
	let d = o ? "}" : "]", [f, ...p] = r.end, m = u;
	if (f?.source === d) m = f.offset + f.source.length;
	else {
		let e = s[0].toUpperCase() + s.substring(1), t = l ? `${e} must end with a ${d}` : `${e} in block collection must be sufficiently indented and end with a ${d}`;
		i(u, l ? "MISSING_CHAR" : "BAD_INDENT", t), f && f.source.length !== 1 && p.unshift(f);
	}
	if (p.length > 0) {
		let e = va(p, m, n.options.strict, i);
		e.comment && (c.comment ? c.comment += "\n" + e.comment : c.comment = e.comment), c.range = [
			r.offset,
			m,
			e.offset
		];
	} else c.range = [
		r.offset,
		m,
		m
	];
	return c;
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/compose-collection.js
function Sa(e, t, n, r, i, a) {
	let o = n.type === "block-map" ? ga(e, t, n, r, a) : n.type === "block-seq" ? _a(e, t, n, r, a) : xa(e, t, n, r, a), s = o.constructor;
	return i === "!" || i === s.tagName ? (o.tag = s.tagName, o) : (i && (o.tag = i), o);
}
function Ca(e, t, n, r, i) {
	let a = r.tag, o = a ? t.directives.tagName(a.source, (e) => i(a, "TAG_RESOLVE_FAILED", e)) : null;
	if (n.type === "block-seq") {
		let { anchor: e, newlineAfterProp: t } = r, n = e && a ? e.offset > a.offset ? e : a : e ?? a;
		n && (!t || t.offset < n.offset) && i(n, "MISSING_CHAR", "Missing newline after block sequence props");
	}
	let s = n.type === "block-map" ? "map" : n.type === "block-seq" ? "seq" : n.start.source === "{" ? "map" : "seq";
	if (!a || !o || o === "!" || o === ni.tagName && s === "map" || o === ii.tagName && s === "seq") return Sa(e, t, n, i, o);
	let c = t.schema.tags.find((e) => e.tag === o && e.collection === s);
	if (!c) {
		let r = t.schema.knownTags[o];
		if (r?.collection === s) t.schema.tags.push(Object.assign({}, r, { default: !1 })), c = r;
		else return r ? i(a, "BAD_COLLECTION_TYPE", `${r.tag} used for ${s} collection, but expects ${r.collection ?? "scalar"}`, !0) : i(a, "TAG_RESOLVE_FAILED", `Unresolved tag: ${o}`, !0), Sa(e, t, n, i, o);
	}
	let l = Sa(e, t, n, i, o, c), u = c.resolve?.(l, (e) => i(a, "TAG_RESOLVE_FAILED", e), t.options) ?? l, d = M(u) ? u : new N(u);
	return d.range = l.range, d.tag = o, c?.format && (d.format = c.format), d;
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/resolve-block-scalar.js
function wa(e, t, n) {
	let r = t.offset, i = Ta(t, e.options.strict, n);
	if (!i) return {
		value: "",
		type: null,
		comment: "",
		range: [
			r,
			r,
			r
		]
	};
	let a = i.mode === ">" ? N.BLOCK_FOLDED : N.BLOCK_LITERAL, o = t.source ? Ea(t.source) : [], s = o.length;
	for (let e = o.length - 1; e >= 0; --e) {
		let t = o[e][1];
		if (t === "" || t === "\r") s = e;
		else break;
	}
	if (s === 0) {
		let e = i.chomp === "+" && o.length > 0 ? "\n".repeat(Math.max(1, o.length - 1)) : "", n = r + i.length;
		return t.source && (n += t.source.length), {
			value: e,
			type: a,
			comment: i.comment,
			range: [
				r,
				n,
				n
			]
		};
	}
	let c = t.indent + i.indent, l = t.offset + i.length, u = 0;
	for (let t = 0; t < s; ++t) {
		let [r, a] = o[t];
		if (a === "" || a === "\r") i.indent === 0 && r.length > c && (c = r.length);
		else {
			r.length < c && n(l + r.length, "MISSING_CHAR", "Block scalars with more-indented leading empty lines must use an explicit indentation indicator"), i.indent === 0 && (c = r.length), u = t, c === 0 && !e.atRoot && n(l, "BAD_INDENT", "Block scalar values in collections must be indented");
			break;
		}
		l += r.length + a.length + 1;
	}
	for (let e = o.length - 1; e >= s; --e) o[e][0].length > c && (s = e + 1);
	let d = "", f = "", p = !1;
	for (let e = 0; e < u; ++e) d += o[e][0].slice(c) + "\n";
	for (let e = u; e < s; ++e) {
		let [t, r] = o[e];
		l += t.length + r.length + 1;
		let s = r[r.length - 1] === "\r";
		/* istanbul ignore if already caught in lexer */
		if (s && (r = r.slice(0, -1)), r && t.length < c) {
			let e = `Block scalar lines must not be less indented than their ${i.indent ? "explicit indentation indicator" : "first line"}`;
			n(l - r.length - (s ? 2 : 1), "BAD_INDENT", e), t = "";
		}
		a === N.BLOCK_LITERAL ? (d += f + t.slice(c) + r, f = "\n") : t.length > c || r[0] === "	" ? (f === " " ? f = "\n" : !p && f === "\n" && (f = "\n\n"), d += f + t.slice(c) + r, f = "\n", p = !0) : r === "" ? f === "\n" ? d += "\n" : f = "\n" : (d += f + r, f = " ", p = !1);
	}
	switch (i.chomp) {
		case "-": break;
		case "+":
			for (let e = s; e < o.length; ++e) d += "\n" + o[e][0].slice(c);
			d[d.length - 1] !== "\n" && (d += "\n");
			break;
		default: d += "\n";
	}
	let m = r + i.length + t.source.length;
	return {
		value: d,
		type: a,
		comment: i.comment,
		range: [
			r,
			m,
			m
		]
	};
}
function Ta({ offset: e, props: t }, n, r) {
	/* istanbul ignore if should not happen */
	if (t[0].type !== "block-scalar-header") return r(t[0], "IMPOSSIBLE", "Block scalar header not found"), null;
	let { source: i } = t[0], a = i[0], o = 0, s = "", c = -1;
	for (let t = 1; t < i.length; ++t) {
		let n = i[t];
		if (!s && (n === "-" || n === "+")) s = n;
		else {
			let r = Number(n);
			!o && r ? o = r : c === -1 && (c = e + t);
		}
	}
	c !== -1 && r(c, "UNEXPECTED_TOKEN", `Block scalar header includes extra characters: ${i}`);
	let l = !1, u = "", d = i.length;
	for (let e = 1; e < t.length; ++e) {
		let i = t[e];
		switch (i.type) {
			case "space": l = !0;
			case "newline":
				d += i.source.length;
				break;
			case "comment":
				n && !l && r(i, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters"), d += i.source.length, u = i.source.substring(1);
				break;
			case "error":
				r(i, "UNEXPECTED_TOKEN", i.message), d += i.source.length;
				break;
			/* istanbul ignore next should not happen */
			default: {
				r(i, "UNEXPECTED_TOKEN", `Unexpected token in block scalar header: ${i.type}`);
				let e = i.source;
				e && typeof e == "string" && (d += e.length);
			}
		}
	}
	return {
		mode: a,
		indent: o,
		chomp: s,
		comment: u,
		length: d
	};
}
function Ea(e) {
	let t = e.split(/\n( *)/), n = t[0], r = n.match(/^( *)/), i = [r?.[1] ? [r[1], n.slice(r[1].length)] : ["", n]];
	for (let e = 1; e < t.length; e += 2) i.push([t[e], t[e + 1]]);
	return i;
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/resolve-flow-scalar.js
function Da(e, t, n) {
	let { offset: r, type: i, source: a, end: o } = e, s, c, l = (e, t, i) => n(r + e, t, i);
	switch (i) {
		case "scalar":
			s = N.PLAIN, c = Oa(a, l);
			break;
		case "single-quoted-scalar":
			s = N.QUOTE_SINGLE, c = ka(a, l);
			break;
		case "double-quoted-scalar":
			s = N.QUOTE_DOUBLE, c = ja(a, l);
			break;
		/* istanbul ignore next should not happen */
		default: return n(e, "UNEXPECTED_TOKEN", `Expected a flow scalar value, but found: ${i}`), {
			value: "",
			type: null,
			comment: "",
			range: [
				r,
				r + a.length,
				r + a.length
			]
		};
	}
	let u = r + a.length, d = va(o, u, t, n);
	return {
		value: c,
		type: s,
		comment: d.comment,
		range: [
			r,
			u,
			d.offset
		]
	};
}
function Oa(e, t) {
	let n = "";
	switch (e[0]) {
		/* istanbul ignore next should not happen */
		case "	":
			n = "a tab character";
			break;
		case ",":
			n = "flow indicator character ,";
			break;
		case "%":
			n = "directive indicator character %";
			break;
		case "|":
		case ">":
			n = `block scalar indicator ${e[0]}`;
			break;
		case "@":
		case "`": n = `reserved character ${e[0]}`;
	}
	return n && t(0, "BAD_SCALAR_START", `Plain value cannot start with ${n}`), Aa(e);
}
function ka(e, t) {
	return (e[e.length - 1] !== "'" || e.length === 1) && t(e.length, "MISSING_CHAR", "Missing closing 'quote"), Aa(e.slice(1, -1)).replace(/''/g, "'");
}
function Aa(e) {
	let t = /(.*?)\r?\n/sy, n = t.exec(e);
	if (!n) return e;
	let r, i;
	try {
		r = /* @__PURE__ */ RegExp("(?<![ 	])[ 	]+$"), i = /* @__PURE__ */ RegExp("^[ 	]+|(?<![ 	])[ 	]+$", "g");
	} catch {
		r = /[ \t]+$/, i = /^[ \t]+|[ \t]+$/g;
	}
	let a = n[1].replace(r, ""), o = " ", s = t.lastIndex;
	for (; n = t.exec(e);) {
		let e = n[1].replace(i, "");
		e === "" ? o === "\n" ? a += o : o = "\n" : (a += o + e, o = " "), s = t.lastIndex;
	}
	let c = /[ \t]*(.*)/sy;
	return c.lastIndex = s, n = c.exec(e), a + o + (n?.[1] ?? "");
}
function ja(e, t) {
	let n = "";
	for (let r = 1; r < e.length - 1; ++r) {
		let i = e[r];
		if (i !== "\r" || e[r + 1] !== "\n") {
			if (i === "\n") {
				let { fold: t, offset: i } = Ma(e, r);
				n += t, r = i;
			} else if (i === "\\") {
				let i = e[++r], a = Na[i];
				if (a) n += a;
				else if (i === "\n") for (i = e[r + 1]; i === " " || i === "	";) i = e[++r + 1];
				else if (i === "\r" && e[r + 1] === "\n") for (i = e[++r + 1]; i === " " || i === "	";) i = e[++r + 1];
				else if (i === "x" || i === "u" || i === "U") {
					let a = i === "x" ? 2 : i === "u" ? 4 : 8;
					n += Pa(e, r + 1, a, t), r += a;
				} else {
					let i = e.substr(r - 1, 2);
					t(r - 1, "BAD_DQ_ESCAPE", `Invalid escape sequence ${i}`), n += i;
				}
			} else if (i === " " || i === "	") {
				let t = r, a = e[r + 1];
				for (; a === " " || a === "	";) a = e[++r + 1];
				a !== "\n" && (a !== "\r" || e[r + 2] !== "\n") && (n += r > t ? e.slice(t, r + 1) : i);
			} else n += i;
		}
	}
	return (e[e.length - 1] !== "\"" || e.length === 1) && t(e.length, "MISSING_CHAR", "Missing closing \"quote"), n;
}
function Ma(e, t) {
	let n = "", r = e[t + 1];
	for (; (r === " " || r === "	" || r === "\n" || r === "\r") && (r !== "\r" || e[t + 2] === "\n");) r === "\n" && (n += "\n"), t += 1, r = e[t + 1];
	return n ||= " ", {
		fold: n,
		offset: t
	};
}
var Na = {
	0: "\0",
	a: "\x07",
	b: "\b",
	e: "\x1B",
	f: "\f",
	n: "\n",
	r: "\r",
	t: "	",
	v: "\v",
	N: "",
	_: "\xA0",
	L: "\u2028",
	P: "\u2029",
	" ": " ",
	"\"": "\"",
	"/": "/",
	"\\": "\\",
	"	": "	"
};
function Pa(e, t, n, r) {
	let i = e.substr(t, n), a = i.length === n && /^[0-9a-fA-F]+$/.test(i) ? parseInt(i, 16) : NaN;
	try {
		return String.fromCodePoint(a);
	} catch {
		let i = e.substr(t - 2, n + 2);
		return r(t - 2, "BAD_DQ_ESCAPE", `Invalid escape sequence ${i}`), i;
	}
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/compose-scalar.js
function Fa(e, t, n, r) {
	let { value: i, type: a, comment: o, range: s } = t.type === "block-scalar" ? wa(e, t, r) : Da(t, e.options.strict, r), c = n ? e.directives.tagName(n.source, (e) => r(n, "TAG_RESOLVE_FAILED", e)) : null, l;
	l = e.options.stringKeys && e.atKey ? e.schema[In] : c ? Ia(e.schema, i, c, n, r) : t.type === "scalar" ? La(e, i, t, r) : e.schema[In];
	let u;
	try {
		let a = l.resolve(i, (e) => r(n ?? t, "TAG_RESOLVE_FAILED", e), e.options);
		u = A(a) ? a : new N(a);
	} catch (e) {
		let a = e instanceof Error ? e.message : String(e);
		r(n ?? t, "TAG_RESOLVE_FAILED", a), u = new N(i);
	}
	return u.range = s, u.source = i, a && (u.type = a), c && (u.tag = c), l.format && (u.format = l.format), o && (u.comment = o), u;
}
function Ia(e, t, n, r, i) {
	if (n === "!") return e[In];
	let a = [];
	for (let t of e.tags) if (!t.collection && t.tag === n) {
		if (t.default && t.test) a.push(t);
		else return t;
	}
	for (let e of a) if (e.test?.test(t)) return e;
	let o = e.knownTags[n];
	return o && !o.collection ? (e.tags.push(Object.assign({}, o, {
		default: !1,
		test: void 0
	})), o) : (i(r, "TAG_RESOLVE_FAILED", `Unresolved tag: ${n}`, n !== "tag:yaml.org,2002:str"), e[In]);
}
function La({ atKey: e, directives: t, schema: n }, r, i, a) {
	let o = n.tags.find((t) => (t.default === !0 || e && t.default === "key") && t.test?.test(r)) || n[In];
	if (n.compat) {
		let e = n.compat.find((e) => e.default && e.test?.test(r)) ?? n[In];
		o.tag !== e.tag && a(i, "TAG_RESOLVE_FAILED", `Value may be parsed as either ${t.tagString(o.tag)} or ${t.tagString(e.tag)}`, !0);
	}
	return o;
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/util-empty-scalar-position.js
function Ra(e, t, n) {
	if (t) {
		n ??= t.length;
		for (let r = n - 1; r >= 0; --r) {
			let n = t[r];
			switch (n.type) {
				case "space":
				case "comment":
				case "newline":
					e -= n.source.length;
					continue;
			}
			for (n = t[++r]; n?.type === "space";) e += n.source.length, n = t[++r];
			break;
		}
	}
	return e;
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/compose-node.js
var za = {
	composeNode: Ba,
	composeEmptyNode: Va
};
function Ba(e, t, n, r) {
	let i = e.atKey, { spaceBefore: a, comment: o, anchor: s, tag: c } = n, l, u = !0;
	switch (t.type) {
		case "alias":
			l = Ha(e, t, r), (s || c) && r(t, "ALIAS_PROPS", "An alias node must not specify any properties");
			break;
		case "scalar":
		case "single-quoted-scalar":
		case "double-quoted-scalar":
		case "block-scalar":
			l = Fa(e, t, c, r), s && (l.anchor = s.source.substring(1));
			break;
		case "block-map":
		case "block-seq":
		case "flow-collection":
			try {
				l = Ca(za, e, t, n, r), s && (l.anchor = s.source.substring(1));
			} catch (e) {
				r(t, "RESOURCE_EXHAUSTION", e instanceof Error ? e.message : String(e));
			}
			break;
		default: r(t, "UNEXPECTED_TOKEN", t.type === "error" ? t.message : `Unsupported token (type: ${t.type})`), u = !1;
	}
	return l ??= Va(e, t.offset, void 0, null, n, r), s && l.anchor === "" && r(s, "BAD_ALIAS", "Anchor cannot be an empty string"), i && e.options.stringKeys && (!A(l) || typeof l.value != "string" || l.tag && l.tag !== "tag:yaml.org,2002:str") && r(c ?? t, "NON_STRING_KEY", "With stringKeys, all keys must be strings"), a && (l.spaceBefore = !0), o && (t.type === "scalar" && t.source === "" ? l.comment = o : l.commentBefore = o), e.options.keepSourceTokens && u && (l.srcToken = t), l;
}
function Va(e, t, n, r, { spaceBefore: i, comment: a, anchor: o, tag: s, end: c }, l) {
	let u = Fa(e, {
		type: "scalar",
		offset: Ra(t, n, r),
		indent: -1,
		source: ""
	}, s, l);
	return o && (u.anchor = o.source.substring(1), u.anchor === "" && l(o, "BAD_ALIAS", "Anchor cannot be an empty string")), i && (u.spaceBefore = !0), a && (u.comment = a, u.range[2] = c), u;
}
function Ha({ options: e }, { offset: t, source: n, end: r }, i) {
	let a = new cr(n.substring(1));
	a.source === "" && i(t, "BAD_ALIAS", "Alias cannot be an empty string"), a.source.endsWith(":") && i(t + n.length - 1, "BAD_ALIAS", "Alias ending in : is ambiguous", !0);
	let o = t + n.length, s = va(r, o, e.strict, i);
	return a.range = [
		t,
		o,
		s.offset
	], s.comment && (a.comment = s.comment), a;
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/compose-doc.js
function Ua(e, t, { offset: n, start: r, value: i, end: a }, o) {
	let s = new aa(void 0, Object.assign({ _directives: t }, e)), c = {
		atKey: !1,
		atRoot: !0,
		directives: s.directives,
		options: s.options,
		schema: s.schema
	}, l = da(r, {
		indicator: "doc-start",
		next: i ?? a?.[0],
		offset: n,
		onError: o,
		parentIndent: 0,
		startOnNewline: !0
	});
	l.found && (s.directives.docStart = !0, i && (i.type === "block-map" || i.type === "block-seq") && !l.hasNewline && o(l.end, "MISSING_CHAR", "Block collection cannot start on same line with directives-end marker")), s.contents = i ? Ba(c, i, l, o) : Va(c, l.end, r, null, l, o);
	let u = s.contents.range[2], d = va(a, u, !1, o);
	return d.comment && (s.comment = d.comment), s.range = [
		n,
		u,
		d.offset
	], s;
}
//#endregion
//#region node_modules/yaml/browser/dist/compose/composer.js
function Wa(e) {
	if (typeof e == "number") return [e, e + 1];
	if (Array.isArray(e)) return e.length === 2 ? e : [e[0], e[1]];
	let { offset: t, source: n } = e;
	return [t, t + (typeof n == "string" ? n.length : 1)];
}
function Ga(e) {
	let t = "", n = !1, r = !1;
	for (let i = 0; i < e.length; ++i) {
		let a = e[i];
		switch (a[0]) {
			case "#":
				t += (t === "" ? "" : r ? "\n\n" : "\n") + (a.substring(1) || " "), n = !0, r = !1;
				break;
			case "%":
				e[i + 1]?.[0] !== "#" && (i += 1), n = !1;
				break;
			default: n || (r = !0), n = !1;
		}
	}
	return {
		comment: t,
		afterEmptyLine: r
	};
}
var Ka = class {
	constructor(e = {}) {
		this.doc = null, this.atDirectives = !1, this.prelude = [], this.errors = [], this.warnings = [], this.onError = (e, t, n, r) => {
			let i = Wa(e);
			r ? this.warnings.push(new la(i, t, n)) : this.errors.push(new ca(i, t, n));
		}, this.directives = new er({ version: e.version || "1.2" }), this.options = e;
	}
	decorate(e, t) {
		let { comment: n, afterEmptyLine: r } = Ga(this.prelude);
		if (n) {
			let i = e.contents;
			if (t) e.comment = e.comment ? `${e.comment}\n${n}` : n;
			else if (r || e.directives.docStart || !i) e.commentBefore = n;
			else if (j(i) && !i.flow && i.items.length > 0) {
				let e = i.items[0];
				k(e) && (e = e.key);
				let t = e.commentBefore;
				e.commentBefore = t ? `${n}\n${t}` : n;
			} else {
				let e = i.commentBefore;
				i.commentBefore = e ? `${n}\n${e}` : n;
			}
		}
		if (t) {
			for (let t = 0; t < this.errors.length; ++t) e.errors.push(this.errors[t]);
			for (let t = 0; t < this.warnings.length; ++t) e.warnings.push(this.warnings[t]);
		} else e.errors = this.errors, e.warnings = this.warnings;
		this.prelude = [], this.errors = [], this.warnings = [];
	}
	streamInfo() {
		return {
			comment: Ga(this.prelude).comment,
			directives: this.directives,
			errors: this.errors,
			warnings: this.warnings
		};
	}
	*compose(e, t = !1, n = -1) {
		for (let t of e) yield* this.next(t);
		yield* this.end(t, n);
	}
	*next(e) {
		switch (e.type) {
			case "directive":
				this.directives.add(e.source, (t, n, r) => {
					let i = Wa(e);
					i[0] += t, this.onError(i, "BAD_DIRECTIVE", n, r);
				}), this.prelude.push(e.source), this.atDirectives = !0;
				break;
			case "document": {
				let t = Ua(this.options, this.directives, e, this.onError);
				this.atDirectives && !t.directives.docStart && this.onError(e, "MISSING_CHAR", "Missing directives-end/doc-start indicator line"), this.decorate(t, !1), this.doc && (yield this.doc), this.doc = t, this.atDirectives = !1;
				break;
			}
			case "byte-order-mark":
			case "space": break;
			case "comment":
			case "newline":
				this.prelude.push(e.source);
				break;
			case "error": {
				let t = e.source ? `${e.message}: ${JSON.stringify(e.source)}` : e.message, n = new ca(Wa(e), "UNEXPECTED_TOKEN", t);
				this.atDirectives || !this.doc ? this.errors.push(n) : this.doc.errors.push(n);
				break;
			}
			case "doc-end": {
				if (!this.doc) {
					this.errors.push(new ca(Wa(e), "UNEXPECTED_TOKEN", "Unexpected doc-end without preceding document"));
					break;
				}
				this.doc.directives.docEnd = !0;
				let t = va(e.end, e.offset + e.source.length, this.doc.options.strict, this.onError);
				if (this.decorate(this.doc, !0), t.comment) {
					let e = this.doc.comment;
					this.doc.comment = e ? `${e}\n${t.comment}` : t.comment;
				}
				this.doc.range[2] = t.offset;
				break;
			}
			default: this.errors.push(new ca(Wa(e), "UNEXPECTED_TOKEN", `Unsupported token ${e.type}`));
		}
	}
	*end(e = !1, t = -1) {
		if (this.doc) this.decorate(this.doc, !0), yield this.doc, this.doc = null;
		else if (e) {
			let e = new aa(void 0, Object.assign({ _directives: this.directives }, this.options));
			this.atDirectives && this.onError(t, "MISSING_CHAR", "Missing directives-end indicator line"), e.range = [
				0,
				t,
				t
			], this.decorate(e, !1), yield e;
		}
	}
}, qa = Symbol("break visit"), Ja = Symbol("skip children"), Ya = Symbol("remove item");
function Xa(e, t) {
	"type" in e && e.type === "document" && (e = {
		start: e.start,
		value: e.value
	}), Za(Object.freeze([]), e, t);
}
Xa.BREAK = qa, Xa.SKIP = Ja, Xa.REMOVE = Ya, Xa.itemAtPath = (e, t) => {
	let n = e;
	for (let [e, r] of t) {
		let t = n?.[e];
		if (t && "items" in t) n = t.items[r];
		else return;
	}
	return n;
}, Xa.parentCollection = (e, t) => {
	let n = Xa.itemAtPath(e, t.slice(0, -1)), r = t[t.length - 1][0], i = n?.[r];
	if (i && "items" in i) return i;
	throw Error("Parent collection not found");
};
function Za(e, t, n) {
	let r = n(t, e);
	if (typeof r == "symbol") return r;
	for (let i of ["key", "value"]) {
		let a = t[i];
		if (a && "items" in a) {
			for (let t = 0; t < a.items.length; ++t) {
				let r = Za(Object.freeze(e.concat([[i, t]])), a.items[t], n);
				if (typeof r == "number") t = r - 1;
				else if (r === qa) return qa;
				else r === Ya && (a.items.splice(t, 1), --t);
			}
			typeof r == "function" && i === "key" && (r = r(t, e));
		}
	}
	return typeof r == "function" ? r(t, e) : r;
}
function Qa(e) {
	switch (e) {
		case "﻿": return "byte-order-mark";
		case "": return "doc-mode";
		case "": return "flow-error-end";
		case "": return "scalar";
		case "---": return "doc-start";
		case "...": return "doc-end";
		case "":
		case "\n":
		case "\r\n": return "newline";
		case "-": return "seq-item-ind";
		case "?": return "explicit-key-ind";
		case ":": return "map-value-ind";
		case "{": return "flow-map-start";
		case "}": return "flow-map-end";
		case "[": return "flow-seq-start";
		case "]": return "flow-seq-end";
		case ",": return "comma";
	}
	switch (e[0]) {
		case " ":
		case "	": return "space";
		case "#": return "comment";
		case "%": return "directive-line";
		case "*": return "alias";
		case "&": return "anchor";
		case "!": return "tag";
		case "'": return "single-quoted-scalar";
		case "\"": return "double-quoted-scalar";
		case "|":
		case ">": return "block-scalar-header";
	}
	return null;
}
//#endregion
//#region node_modules/yaml/browser/dist/parse/lexer.js
function $a(e) {
	switch (e) {
		case void 0:
		case " ":
		case "\n":
		case "\r":
		case "	": return !0;
		default: return !1;
	}
}
var eo = /* @__PURE__ */ new Set("0123456789ABCDEFabcdef"), to = /* @__PURE__ */ new Set("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-#;/?:@&=+$_.!~*'()"), no = /* @__PURE__ */ new Set(",[]{}"), ro = /* @__PURE__ */ new Set(" ,[]{}\n\r	"), io = (e) => !e || ro.has(e), ao = class {
	constructor() {
		this.atEnd = !1, this.blockScalarIndent = -1, this.blockScalarKeep = !1, this.buffer = "", this.flowKey = !1, this.flowLevel = 0, this.indentNext = 0, this.indentValue = 0, this.lineEndPos = null, this.next = null, this.pos = 0;
	}
	*lex(e, t = !1) {
		if (e) {
			if (typeof e != "string") throw TypeError("source is not a string");
			this.buffer = this.buffer ? this.buffer + e : e, this.lineEndPos = null;
		}
		this.atEnd = !t;
		let n = this.next ?? "stream";
		for (; n && (t || this.hasChars(1));) n = yield* this.parseNext(n);
	}
	atLineEnd() {
		let e = this.pos, t = this.buffer[e];
		for (; t === " " || t === "	";) t = this.buffer[++e];
		return !t || t === "#" || t === "\n" || t === "\r" && this.buffer[e + 1] === "\n";
	}
	charAt(e) {
		return this.buffer[this.pos + e];
	}
	continueScalar(e) {
		let t = this.buffer[e];
		if (this.indentNext > 0) {
			let n = 0;
			for (; t === " ";) t = this.buffer[++n + e];
			if (t === "\r") {
				let t = this.buffer[n + e + 1];
				if (t === "\n" || !t && !this.atEnd) return e + n + 1;
			}
			return t === "\n" || n >= this.indentNext || !t && !this.atEnd ? e + n : -1;
		}
		if (t === "-" || t === ".") {
			let t = this.buffer.substr(e, 3);
			if ((t === "---" || t === "...") && $a(this.buffer[e + 3])) return -1;
		}
		return e;
	}
	getLine() {
		let e = this.lineEndPos;
		return (typeof e != "number" || e !== -1 && e < this.pos) && (e = this.buffer.indexOf("\n", this.pos), this.lineEndPos = e), e === -1 ? this.atEnd ? this.buffer.substring(this.pos) : null : (this.buffer[e - 1] === "\r" && --e, this.buffer.substring(this.pos, e));
	}
	hasChars(e) {
		return this.pos + e <= this.buffer.length;
	}
	setNext(e) {
		return this.buffer = this.buffer.substring(this.pos), this.pos = 0, this.lineEndPos = null, this.next = e, null;
	}
	peek(e) {
		return this.buffer.substr(this.pos, e);
	}
	*parseNext(e) {
		switch (e) {
			case "stream": return yield* this.parseStream();
			case "line-start": return yield* this.parseLineStart();
			case "block-start": return yield* this.parseBlockStart();
			case "doc": return yield* this.parseDocument();
			case "flow": return yield* this.parseFlowCollection();
			case "quoted-scalar": return yield* this.parseQuotedScalar();
			case "block-scalar": return yield* this.parseBlockScalar();
			case "plain-scalar": return yield* this.parsePlainScalar();
		}
	}
	*parseStream() {
		let e = this.getLine();
		if (e === null) return this.setNext("stream");
		if (e[0] === "﻿" && (yield* this.pushCount(1), e = e.substring(1)), e[0] === "%") {
			let t = e.length, n = e.indexOf("#");
			for (; n !== -1;) {
				let r = e[n - 1];
				if (r === " " || r === "	") {
					t = n - 1;
					break;
				}
				n = e.indexOf("#", n + 1);
			}
			for (;;) {
				let n = e[t - 1];
				if (n === " " || n === "	") --t;
				else break;
			}
			let r = (yield* this.pushCount(t)) + (yield* this.pushSpaces(!0));
			return yield* this.pushCount(e.length - r), this.pushNewline(), "stream";
		}
		if (this.atLineEnd()) {
			let t = yield* this.pushSpaces(!0);
			return yield* this.pushCount(e.length - t), yield* this.pushNewline(), "stream";
		}
		return yield "", yield* this.parseLineStart();
	}
	*parseLineStart() {
		let e = this.charAt(0);
		if (!e && !this.atEnd) return this.setNext("line-start");
		if (e === "-" || e === ".") {
			if (!this.atEnd && !this.hasChars(4)) return this.setNext("line-start");
			let e = this.peek(3);
			if ((e === "---" || e === "...") && $a(this.charAt(3))) return yield* this.pushCount(3), this.indentValue = 0, this.indentNext = 0, e === "---" ? "doc" : "stream";
		}
		return this.indentValue = yield* this.pushSpaces(!1), this.indentNext > this.indentValue && !$a(this.charAt(1)) && (this.indentNext = this.indentValue), yield* this.parseBlockStart();
	}
	*parseBlockStart() {
		let [e, t] = this.peek(2);
		if (!t && !this.atEnd) return this.setNext("block-start");
		if ((e === "-" || e === "?" || e === ":") && $a(t)) {
			let e = (yield* this.pushCount(1)) + (yield* this.pushSpaces(!0));
			return this.indentNext = this.indentValue + 1, this.indentValue += e, "block-start";
		}
		return "doc";
	}
	*parseDocument() {
		yield* this.pushSpaces(!0);
		let e = this.getLine();
		if (e === null) return this.setNext("doc");
		let t = yield* this.pushIndicators();
		switch (e[t]) {
			case "#": yield* this.pushCount(e.length - t);
			case void 0: return yield* this.pushNewline(), yield* this.parseLineStart();
			case "{":
			case "[": return yield* this.pushCount(1), this.flowKey = !1, this.flowLevel = 1, "flow";
			case "}":
			case "]": return yield* this.pushCount(1), "doc";
			case "*": return yield* this.pushUntil(io), "doc";
			case "\"":
			case "'": return yield* this.parseQuotedScalar();
			case "|":
			case ">": return t += yield* this.parseBlockScalarHeader(), t += yield* this.pushSpaces(!0), yield* this.pushCount(e.length - t), yield* this.pushNewline(), yield* this.parseBlockScalar();
			default: return yield* this.parsePlainScalar();
		}
	}
	*parseFlowCollection() {
		let e, t, n = -1;
		do
			e = yield* this.pushNewline(), e > 0 ? (t = yield* this.pushSpaces(!1), this.indentValue = n = t) : t = 0, t += yield* this.pushSpaces(!0);
		while (e + t > 0);
		let r = this.getLine();
		if (r === null) return this.setNext("flow");
		if ((n !== -1 && n < this.indentNext && r[0] !== "#" || n === 0 && (r.startsWith("---") || r.startsWith("...")) && $a(r[3])) && (n !== this.indentNext - 1 || this.flowLevel !== 1 || r[0] !== "]" && r[0] !== "}")) return this.flowLevel = 0, yield "", yield* this.parseLineStart();
		let i = 0;
		for (; r[i] === ",";) i += yield* this.pushCount(1), i += yield* this.pushSpaces(!0), this.flowKey = !1;
		switch (i += yield* this.pushIndicators(), r[i]) {
			case void 0: return "flow";
			case "#": return yield* this.pushCount(r.length - i), "flow";
			case "{":
			case "[": return yield* this.pushCount(1), this.flowKey = !1, this.flowLevel += 1, "flow";
			case "}":
			case "]": return yield* this.pushCount(1), this.flowKey = !0, --this.flowLevel, this.flowLevel ? "flow" : "doc";
			case "*": return yield* this.pushUntil(io), "flow";
			case "\"":
			case "'": return this.flowKey = !0, yield* this.parseQuotedScalar();
			case ":": {
				let e = this.charAt(1);
				if (this.flowKey || $a(e) || e === ",") return this.flowKey = !1, yield* this.pushCount(1), yield* this.pushSpaces(!0), "flow";
			}
			default: return this.flowKey = !1, yield* this.parsePlainScalar();
		}
	}
	*parseQuotedScalar() {
		let e = this.charAt(0), t = this.buffer.indexOf(e, this.pos + 1);
		if (e === "'") for (; t !== -1 && this.buffer[t + 1] === "'";) t = this.buffer.indexOf("'", t + 2);
		else for (; t !== -1;) {
			let e = 0;
			for (; this.buffer[t - 1 - e] === "\\";) e += 1;
			if (e % 2 == 0) break;
			t = this.buffer.indexOf("\"", t + 1);
		}
		let n = this.buffer.substring(0, t), r = n.indexOf("\n", this.pos);
		if (r !== -1) {
			for (; r !== -1;) {
				let e = this.continueScalar(r + 1);
				if (e === -1) break;
				r = n.indexOf("\n", e);
			}
			r !== -1 && (t = r - (n[r - 1] === "\r" ? 2 : 1));
		}
		if (t === -1) {
			if (!this.atEnd) return this.setNext("quoted-scalar");
			t = this.buffer.length;
		}
		return yield* this.pushToIndex(t + 1, !1), this.flowLevel ? "flow" : "doc";
	}
	*parseBlockScalarHeader() {
		this.blockScalarIndent = -1, this.blockScalarKeep = !1;
		let e = this.pos;
		for (;;) {
			let t = this.buffer[++e];
			if (t === "+") this.blockScalarKeep = !0;
			else if (t > "0" && t <= "9") this.blockScalarIndent = Number(t) - 1;
			else if (t !== "-") break;
		}
		return yield* this.pushUntil((e) => $a(e) || e === "#");
	}
	*parseBlockScalar() {
		let e = this.pos - 1, t = 0, n;
		loop: for (let r = this.pos; n = this.buffer[r]; ++r) switch (n) {
			case " ":
				t += 1;
				break;
			case "\n":
				e = r, t = 0;
				break;
			case "\r": {
				let e = this.buffer[r + 1];
				if (!e && !this.atEnd) return this.setNext("block-scalar");
				if (e === "\n") break;
			}
			default: break loop;
		}
		if (!n && !this.atEnd) return this.setNext("block-scalar");
		if (t >= this.indentNext) {
			this.indentNext = this.blockScalarIndent === -1 ? t : this.blockScalarIndent + (this.indentNext === 0 ? 1 : this.indentNext);
			do {
				let t = this.continueScalar(e + 1);
				if (t === -1) break;
				e = this.buffer.indexOf("\n", t);
			} while (e !== -1);
			if (e === -1) {
				if (!this.atEnd) return this.setNext("block-scalar");
				e = this.buffer.length;
			}
		}
		let r = e + 1;
		for (n = this.buffer[r]; n === " ";) n = this.buffer[++r];
		if (n === "	") {
			for (; n === "	" || n === " " || n === "\r" || n === "\n";) n = this.buffer[++r];
			e = r - 1;
		} else if (!this.blockScalarKeep) do {
			let n = e - 1, r = this.buffer[n];
			r === "\r" && (r = this.buffer[--n]);
			let i = n;
			for (; r === " ";) r = this.buffer[--n];
			if (r === "\n" && n >= this.pos && n + 1 + t > i) e = n;
			else break;
		} while (!0);
		return yield "", yield* this.pushToIndex(e + 1, !0), yield* this.parseLineStart();
	}
	*parsePlainScalar() {
		let e = this.flowLevel > 0, t = this.pos - 1, n = this.pos - 1, r;
		for (; r = this.buffer[++n];) if (r === ":") {
			let r = this.buffer[n + 1];
			if ($a(r) || e && no.has(r)) break;
			t = n;
		} else if ($a(r)) {
			let i = this.buffer[n + 1];
			if (r === "\r" && (i === "\n" ? (n += 1, r = "\n", i = this.buffer[n + 1]) : t = n), i === "#" || e && no.has(i)) break;
			if (r === "\n") {
				let e = this.continueScalar(n + 1);
				if (e === -1) break;
				n = Math.max(n, e - 2);
			}
		} else {
			if (e && no.has(r)) break;
			t = n;
		}
		return !r && !this.atEnd ? this.setNext("plain-scalar") : (yield "", yield* this.pushToIndex(t + 1, !0), e ? "flow" : "doc");
	}
	*pushCount(e) {
		return e > 0 ? (yield this.buffer.substr(this.pos, e), this.pos += e, e) : 0;
	}
	*pushToIndex(e, t) {
		let n = this.buffer.slice(this.pos, e);
		return n ? (yield n, this.pos += n.length, n.length) : (t && (yield ""), 0);
	}
	*pushIndicators() {
		let e = 0;
		loop: for (;;) {
			switch (this.charAt(0)) {
				case "!":
					e += yield* this.pushTag(), e += yield* this.pushSpaces(!0);
					continue loop;
				case "&":
					e += yield* this.pushUntil(io), e += yield* this.pushSpaces(!0);
					continue loop;
				case "-":
				case "?":
				case ":": {
					let t = this.flowLevel > 0, n = this.charAt(1);
					if ($a(n) || t && no.has(n)) {
						t ? this.flowKey &&= !1 : this.indentNext = this.indentValue + 1, e += yield* this.pushCount(1), e += yield* this.pushSpaces(!0);
						continue loop;
					}
				}
			}
			break loop;
		}
		return e;
	}
	*pushTag() {
		if (this.charAt(1) === "<") {
			let e = this.pos + 2, t = this.buffer[e];
			for (; !$a(t) && t !== ">";) t = this.buffer[++e];
			return yield* this.pushToIndex(t === ">" ? e + 1 : e, !1);
		}
		{
			let e = this.pos + 1, t = this.buffer[e];
			for (; t;) if (to.has(t)) t = this.buffer[++e];
			else if (t === "%" && eo.has(this.buffer[e + 1]) && eo.has(this.buffer[e + 2])) t = this.buffer[e += 3];
			else break;
			return yield* this.pushToIndex(e, !1);
		}
	}
	*pushNewline() {
		let e = this.buffer[this.pos];
		return e === "\n" ? yield* this.pushCount(1) : e === "\r" && this.charAt(1) === "\n" ? yield* this.pushCount(2) : 0;
	}
	*pushSpaces(e) {
		let t = this.pos - 1, n;
		do
			n = this.buffer[++t];
		while (n === " " || e && n === "	");
		let r = t - this.pos;
		return r > 0 && (yield this.buffer.substr(this.pos, r), this.pos = t), r;
	}
	*pushUntil(e) {
		let t = this.pos, n = this.buffer[t];
		for (; !e(n);) n = this.buffer[++t];
		return yield* this.pushToIndex(t, !1);
	}
}, oo = class {
	constructor() {
		this.lineStarts = [], this.addNewLine = (e) => this.lineStarts.push(e), this.linePos = (e) => {
			let t = 0, n = this.lineStarts.length;
			for (; t < n;) {
				let r = t + n >> 1;
				this.lineStarts[r] < e ? t = r + 1 : n = r;
			}
			if (this.lineStarts[t] === e) return {
				line: t + 1,
				col: 1
			};
			if (t === 0) return {
				line: 0,
				col: e
			};
			let r = this.lineStarts[t - 1];
			return {
				line: t,
				col: e - r + 1
			};
		};
	}
};
//#endregion
//#region node_modules/yaml/browser/dist/parse/parser.js
function so(e, t) {
	for (let n = 0; n < e.length; ++n) if (e[n].type === t) return !0;
	return !1;
}
function co(e) {
	for (let t = 0; t < e.length; ++t) switch (e[t].type) {
		case "space":
		case "comment":
		case "newline": break;
		default: return t;
	}
	return -1;
}
function lo(e) {
	switch (e?.type) {
		case "alias":
		case "scalar":
		case "single-quoted-scalar":
		case "double-quoted-scalar":
		case "flow-collection": return !0;
		default: return !1;
	}
}
function uo(e) {
	switch (e.type) {
		case "document": return e.start;
		case "block-map": {
			let t = e.items[e.items.length - 1];
			return t.sep ?? t.start;
		}
		case "block-seq": return e.items[e.items.length - 1].start;
		/* istanbul ignore next should not happen */
		default: return [];
	}
}
function fo(e) {
	if (e.length === 0) return [];
	let t = e.length;
	loop: for (; --t >= 0;) switch (e[t].type) {
		case "doc-start":
		case "explicit-key-ind":
		case "map-value-ind":
		case "seq-item-ind":
		case "newline": break loop;
	}
	for (; e[++t]?.type === "space";);
	return e.splice(t, e.length);
}
function po(e, t) {
	if (t.length < 1e5) Array.prototype.push.apply(e, t);
	else for (let n = 0; n < t.length; ++n) e.push(t[n]);
}
function mo(e) {
	if (e.start.type === "flow-seq-start") for (let t of e.items) t.sep && !t.value && !so(t.start, "explicit-key-ind") && !so(t.sep, "map-value-ind") && (t.key && (t.value = t.key), delete t.key, lo(t.value) ? t.value.end ? po(t.value.end, t.sep) : t.value.end = t.sep : po(t.start, t.sep), delete t.sep);
}
var ho = class {
	constructor(e) {
		this.atNewLine = !0, this.atScalar = !1, this.indent = 0, this.offset = 0, this.onKeyLine = !1, this.stack = [], this.source = "", this.type = "", this.lexer = new ao(), this.onNewLine = e;
	}
	*parse(e, t = !1) {
		this.onNewLine && this.offset === 0 && this.onNewLine(0);
		for (let n of this.lexer.lex(e, t)) yield* this.next(n);
		t || (yield* this.end());
	}
	*next(e) {
		if (this.source = e, this.atScalar) {
			this.atScalar = !1, yield* this.step(), this.offset += e.length;
			return;
		}
		let t = Qa(e);
		if (!t) {
			let t = `Not a YAML token: ${e}`;
			yield* this.pop({
				type: "error",
				offset: this.offset,
				message: t,
				source: e
			}), this.offset += e.length;
		} else if (t === "scalar") this.atNewLine = !1, this.atScalar = !0, this.type = "scalar";
		else {
			switch (this.type = t, yield* this.step(), t) {
				case "newline":
					this.atNewLine = !0, this.indent = 0, this.onNewLine && this.onNewLine(this.offset + e.length);
					break;
				case "space":
					this.atNewLine && e[0] === " " && (this.indent += e.length);
					break;
				case "explicit-key-ind":
				case "map-value-ind":
				case "seq-item-ind":
					this.atNewLine && (this.indent += e.length);
					break;
				case "doc-mode":
				case "flow-error-end": return;
				default: this.atNewLine = !1;
			}
			this.offset += e.length;
		}
	}
	*end() {
		for (; this.stack.length > 0;) yield* this.pop();
	}
	get sourceToken() {
		return {
			type: this.type,
			offset: this.offset,
			indent: this.indent,
			source: this.source
		};
	}
	*step() {
		let e = this.peek(1);
		if (this.type === "doc-end" && e?.type !== "doc-end") {
			for (; this.stack.length > 0;) yield* this.pop();
			this.stack.push({
				type: "doc-end",
				offset: this.offset,
				source: this.source
			});
			return;
		}
		if (!e) return yield* this.stream();
		switch (e.type) {
			case "document": return yield* this.document(e);
			case "alias":
			case "scalar":
			case "single-quoted-scalar":
			case "double-quoted-scalar": return yield* this.scalar(e);
			case "block-scalar": return yield* this.blockScalar(e);
			case "block-map": return yield* this.blockMap(e);
			case "block-seq": return yield* this.blockSequence(e);
			case "flow-collection": return yield* this.flowCollection(e);
			case "doc-end": return yield* this.documentEnd(e);
		}
		/* istanbul ignore next should not happen */
		yield* this.pop();
	}
	peek(e) {
		return this.stack[this.stack.length - e];
	}
	*pop(e) {
		let t = e ?? this.stack.pop();
		/* istanbul ignore if should not happen */
		if (!t) yield {
			type: "error",
			offset: this.offset,
			source: "",
			message: "Tried to pop an empty stack"
		};
		else if (this.stack.length === 0) yield t;
		else {
			let e = this.peek(1);
			switch (t.type === "block-scalar" ? t.indent = "indent" in e ? e.indent : 0 : t.type === "flow-collection" && e.type === "document" && (t.indent = 0), t.type === "flow-collection" && mo(t), e.type) {
				case "document":
					e.value = t;
					break;
				case "block-scalar":
					e.props.push(t);
					break;
				case "block-map": {
					let n = e.items[e.items.length - 1];
					if (n.value) {
						e.items.push({
							start: [],
							key: t,
							sep: []
						}), this.onKeyLine = !0;
						return;
					}
					if (n.sep) n.value = t;
					else {
						Object.assign(n, {
							key: t,
							sep: []
						}), this.onKeyLine = !n.explicitKey;
						return;
					}
					break;
				}
				case "block-seq": {
					let n = e.items[e.items.length - 1];
					n.value ? e.items.push({
						start: [],
						value: t
					}) : n.value = t;
					break;
				}
				case "flow-collection": {
					let n = e.items[e.items.length - 1];
					!n || n.value ? e.items.push({
						start: [],
						key: t,
						sep: []
					}) : n.sep ? n.value = t : Object.assign(n, {
						key: t,
						sep: []
					});
					return;
				}
				/* istanbul ignore next should not happen */
				default: yield* this.pop(), yield* this.pop(t);
			}
			if ((e.type === "document" || e.type === "block-map" || e.type === "block-seq") && (t.type === "block-map" || t.type === "block-seq")) {
				let n = t.items[t.items.length - 1];
				n && !n.sep && !n.value && n.start.length > 0 && co(n.start) === -1 && (t.indent === 0 || n.start.every((e) => e.type !== "comment" || e.indent < t.indent)) && (e.type === "document" ? e.end = n.start : e.items.push({ start: n.start }), t.items.splice(-1, 1));
			}
		}
	}
	*stream() {
		switch (this.type) {
			case "directive-line":
				yield {
					type: "directive",
					offset: this.offset,
					source: this.source
				};
				return;
			case "byte-order-mark":
			case "space":
			case "comment":
			case "newline":
				yield this.sourceToken;
				return;
			case "doc-mode":
			case "doc-start": {
				let e = {
					type: "document",
					offset: this.offset,
					start: []
				};
				this.type === "doc-start" && e.start.push(this.sourceToken), this.stack.push(e);
				return;
			}
		}
		yield {
			type: "error",
			offset: this.offset,
			message: `Unexpected ${this.type} token in YAML stream`,
			source: this.source
		};
	}
	*document(e) {
		if (e.value) return yield* this.lineEnd(e);
		switch (this.type) {
			case "doc-start":
				co(e.start) === -1 ? e.start.push(this.sourceToken) : (yield* this.pop(), yield* this.step());
				return;
			case "anchor":
			case "tag":
			case "space":
			case "comment":
			case "newline":
				e.start.push(this.sourceToken);
				return;
		}
		let t = this.startBlockValue(e);
		t ? this.stack.push(t) : yield {
			type: "error",
			offset: this.offset,
			message: `Unexpected ${this.type} token in YAML document`,
			source: this.source
		};
	}
	*scalar(e) {
		if (this.type === "map-value-ind") {
			let t = fo(uo(this.peek(2))), n;
			e.end ? (n = e.end, n.push(this.sourceToken), delete e.end) : n = [this.sourceToken];
			let r = {
				type: "block-map",
				offset: e.offset,
				indent: e.indent,
				items: [{
					start: t,
					key: e,
					sep: n
				}]
			};
			this.onKeyLine = !0, this.stack[this.stack.length - 1] = r;
		} else yield* this.lineEnd(e);
	}
	*blockScalar(e) {
		switch (this.type) {
			case "space":
			case "comment":
			case "newline":
				e.props.push(this.sourceToken);
				return;
			case "scalar":
				if (e.source = this.source, this.atNewLine = !0, this.indent = 0, this.onNewLine) {
					let e = this.source.indexOf("\n") + 1;
					for (; e !== 0;) this.onNewLine(this.offset + e), e = this.source.indexOf("\n", e) + 1;
				}
				yield* this.pop();
				break;
			/* istanbul ignore next should not happen */
			default: yield* this.pop(), yield* this.step();
		}
	}
	*blockMap(e) {
		let t = e.items[e.items.length - 1];
		switch (this.type) {
			case "newline":
				if (this.onKeyLine = !1, t.value) {
					let n = "end" in t.value ? t.value.end : void 0;
					(Array.isArray(n) ? n[n.length - 1] : void 0)?.type === "comment" ? n?.push(this.sourceToken) : e.items.push({ start: [this.sourceToken] });
				} else t.sep ? t.sep.push(this.sourceToken) : t.start.push(this.sourceToken);
				return;
			case "space":
			case "comment":
				if (t.value) e.items.push({ start: [this.sourceToken] });
				else if (t.sep) t.sep.push(this.sourceToken);
				else {
					if (this.atIndentedComment(t.start, e.indent)) {
						let n = e.items[e.items.length - 2]?.value?.end;
						if (Array.isArray(n)) {
							po(n, t.start), n.push(this.sourceToken), e.items.pop();
							return;
						}
					}
					t.start.push(this.sourceToken);
				}
				return;
		}
		if (this.indent >= e.indent) {
			let n = !this.onKeyLine && this.indent === e.indent, r = n && (t.sep || t.explicitKey) && this.type !== "seq-item-ind", i = [];
			if (r && t.sep && !t.value) {
				let n = [];
				for (let r = 0; r < t.sep.length; ++r) {
					let i = t.sep[r];
					switch (i.type) {
						case "newline":
							n.push(r);
							break;
						case "space": break;
						case "comment":
							i.indent > e.indent && (n.length = 0);
							break;
						default: n.length = 0;
					}
				}
				n.length >= 2 && (i = t.sep.splice(n[1]));
			}
			switch (this.type) {
				case "anchor":
				case "tag":
					r || t.value ? (i.push(this.sourceToken), e.items.push({ start: i }), this.onKeyLine = !0) : t.sep ? t.sep.push(this.sourceToken) : t.start.push(this.sourceToken);
					return;
				case "explicit-key-ind":
					!t.sep && !t.explicitKey ? (t.start.push(this.sourceToken), t.explicitKey = !0) : r || t.value ? (i.push(this.sourceToken), e.items.push({
						start: i,
						explicitKey: !0
					})) : this.stack.push({
						type: "block-map",
						offset: this.offset,
						indent: this.indent,
						items: [{
							start: [this.sourceToken],
							explicitKey: !0
						}]
					}), this.onKeyLine = !0;
					return;
				case "map-value-ind":
					if (t.explicitKey) {
						if (!t.sep) {
							if (so(t.start, "newline")) Object.assign(t, {
								key: null,
								sep: [this.sourceToken]
							});
							else {
								let e = fo(t.start);
								this.stack.push({
									type: "block-map",
									offset: this.offset,
									indent: this.indent,
									items: [{
										start: e,
										key: null,
										sep: [this.sourceToken]
									}]
								});
							}
						} else if (t.value) e.items.push({
							start: [],
							key: null,
							sep: [this.sourceToken]
						});
						else if (so(t.sep, "map-value-ind")) this.stack.push({
							type: "block-map",
							offset: this.offset,
							indent: this.indent,
							items: [{
								start: i,
								key: null,
								sep: [this.sourceToken]
							}]
						});
						else if (lo(t.key) && !so(t.sep, "newline")) {
							let e = fo(t.start), n = t.key, r = t.sep;
							r.push(this.sourceToken), delete t.key, delete t.sep, this.stack.push({
								type: "block-map",
								offset: this.offset,
								indent: this.indent,
								items: [{
									start: e,
									key: n,
									sep: r
								}]
							});
						} else i.length > 0 ? t.sep = t.sep.concat(i, this.sourceToken) : t.sep.push(this.sourceToken);
					} else t.sep ? t.value || r ? e.items.push({
						start: i,
						key: null,
						sep: [this.sourceToken]
					}) : so(t.sep, "map-value-ind") ? this.stack.push({
						type: "block-map",
						offset: this.offset,
						indent: this.indent,
						items: [{
							start: [],
							key: null,
							sep: [this.sourceToken]
						}]
					}) : t.sep.push(this.sourceToken) : Object.assign(t, {
						key: null,
						sep: [this.sourceToken]
					});
					this.onKeyLine = !0;
					return;
				case "alias":
				case "scalar":
				case "single-quoted-scalar":
				case "double-quoted-scalar": {
					let n = this.flowScalar(this.type);
					r || t.value ? (e.items.push({
						start: i,
						key: n,
						sep: []
					}), this.onKeyLine = !0) : t.sep ? this.stack.push(n) : (Object.assign(t, {
						key: n,
						sep: []
					}), this.onKeyLine = !0);
					return;
				}
				default: {
					let r = this.startBlockValue(e);
					if (r) {
						if (r.type === "block-seq") {
							if (!t.explicitKey && t.sep && !so(t.sep, "newline")) {
								yield* this.pop({
									type: "error",
									offset: this.offset,
									message: "Unexpected block-seq-ind on same line with key",
									source: this.source
								});
								return;
							}
						} else n && e.items.push({ start: i });
						this.stack.push(r);
						return;
					}
				}
			}
		}
		yield* this.pop(), yield* this.step();
	}
	*blockSequence(e) {
		let t = e.items[e.items.length - 1];
		switch (this.type) {
			case "newline":
				if (t.value) {
					let n = "end" in t.value ? t.value.end : void 0;
					(Array.isArray(n) ? n[n.length - 1] : void 0)?.type === "comment" ? n?.push(this.sourceToken) : e.items.push({ start: [this.sourceToken] });
				} else t.start.push(this.sourceToken);
				return;
			case "space":
			case "comment":
				if (t.value) e.items.push({ start: [this.sourceToken] });
				else {
					if (this.atIndentedComment(t.start, e.indent)) {
						let n = e.items[e.items.length - 2]?.value?.end;
						if (Array.isArray(n)) {
							po(n, t.start), n.push(this.sourceToken), e.items.pop();
							return;
						}
					}
					t.start.push(this.sourceToken);
				}
				return;
			case "anchor":
			case "tag":
				if (t.value || this.indent <= e.indent) break;
				t.start.push(this.sourceToken);
				return;
			case "seq-item-ind":
				if (this.indent !== e.indent) break;
				t.value || so(t.start, "seq-item-ind") ? e.items.push({ start: [this.sourceToken] }) : t.start.push(this.sourceToken);
				return;
		}
		if (this.indent > e.indent) {
			let t = this.startBlockValue(e);
			if (t) {
				this.stack.push(t);
				return;
			}
		}
		yield* this.pop(), yield* this.step();
	}
	*flowCollection(e) {
		let t = e.items[e.items.length - 1];
		if (this.type === "flow-error-end") {
			let e;
			do
				yield* this.pop(), e = this.peek(1);
			while (e?.type === "flow-collection");
		} else if (e.end.length === 0) {
			switch (this.type) {
				case "comma":
				case "explicit-key-ind":
					!t || t.sep ? e.items.push({ start: [this.sourceToken] }) : t.start.push(this.sourceToken);
					return;
				case "map-value-ind":
					!t || t.value ? e.items.push({
						start: [],
						key: null,
						sep: [this.sourceToken]
					}) : t.sep ? t.sep.push(this.sourceToken) : Object.assign(t, {
						key: null,
						sep: [this.sourceToken]
					});
					return;
				case "space":
				case "comment":
				case "newline":
				case "anchor":
				case "tag":
					!t || t.value ? e.items.push({ start: [this.sourceToken] }) : t.sep ? t.sep.push(this.sourceToken) : t.start.push(this.sourceToken);
					return;
				case "alias":
				case "scalar":
				case "single-quoted-scalar":
				case "double-quoted-scalar": {
					let n = this.flowScalar(this.type);
					!t || t.value ? e.items.push({
						start: [],
						key: n,
						sep: []
					}) : t.sep ? this.stack.push(n) : Object.assign(t, {
						key: n,
						sep: []
					});
					return;
				}
				case "flow-map-end":
				case "flow-seq-end":
					e.end.push(this.sourceToken);
					return;
			}
			let n = this.startBlockValue(e);
			/* istanbul ignore else should not happen */
			n ? this.stack.push(n) : (yield* this.pop(), yield* this.step());
		} else {
			let t = this.peek(2);
			if (t.type === "block-map" && (this.type === "map-value-ind" && t.indent === e.indent || this.type === "newline" && !t.items[t.items.length - 1].sep)) yield* this.pop(), yield* this.step();
			else if (this.type === "map-value-ind" && t.type !== "flow-collection") {
				let n = fo(uo(t));
				mo(e);
				let r = e.end.splice(1, e.end.length);
				r.push(this.sourceToken);
				let i = {
					type: "block-map",
					offset: e.offset,
					indent: e.indent,
					items: [{
						start: n,
						key: e,
						sep: r
					}]
				};
				this.onKeyLine = !0, this.stack[this.stack.length - 1] = i;
			} else yield* this.lineEnd(e);
		}
	}
	flowScalar(e) {
		if (this.onNewLine) {
			let e = this.source.indexOf("\n") + 1;
			for (; e !== 0;) this.onNewLine(this.offset + e), e = this.source.indexOf("\n", e) + 1;
		}
		return {
			type: e,
			offset: this.offset,
			indent: this.indent,
			source: this.source
		};
	}
	startBlockValue(e) {
		switch (this.type) {
			case "alias":
			case "scalar":
			case "single-quoted-scalar":
			case "double-quoted-scalar": return this.flowScalar(this.type);
			case "block-scalar-header": return {
				type: "block-scalar",
				offset: this.offset,
				indent: this.indent,
				props: [this.sourceToken],
				source: ""
			};
			case "flow-map-start":
			case "flow-seq-start": return {
				type: "flow-collection",
				offset: this.offset,
				indent: this.indent,
				start: this.sourceToken,
				items: [],
				end: []
			};
			case "seq-item-ind": return {
				type: "block-seq",
				offset: this.offset,
				indent: this.indent,
				items: [{ start: [this.sourceToken] }]
			};
			case "explicit-key-ind": {
				this.onKeyLine = !0;
				let t = fo(uo(e));
				return t.push(this.sourceToken), {
					type: "block-map",
					offset: this.offset,
					indent: this.indent,
					items: [{
						start: t,
						explicitKey: !0
					}]
				};
			}
			case "map-value-ind": {
				this.onKeyLine = !0;
				let t = fo(uo(e));
				return {
					type: "block-map",
					offset: this.offset,
					indent: this.indent,
					items: [{
						start: t,
						key: null,
						sep: [this.sourceToken]
					}]
				};
			}
		}
		return null;
	}
	atIndentedComment(e, t) {
		return this.type !== "comment" || this.indent <= t ? !1 : e.every((e) => e.type === "newline" || e.type === "space");
	}
	*documentEnd(e) {
		this.type !== "doc-mode" && (e.end ? e.end.push(this.sourceToken) : e.end = [this.sourceToken], this.type === "newline" && (yield* this.pop()));
	}
	*lineEnd(e) {
		switch (this.type) {
			case "comma":
			case "doc-start":
			case "doc-end":
			case "flow-seq-end":
			case "flow-map-end":
			case "map-value-ind":
				yield* this.pop(), yield* this.step();
				break;
			case "newline": this.onKeyLine = !1;
			default: e.end ? e.end.push(this.sourceToken) : e.end = [this.sourceToken], this.type === "newline" && (yield* this.pop());
		}
	}
};
//#endregion
//#region node_modules/yaml/browser/dist/public-api.js
function go(e) {
	let t = e.prettyErrors !== !1;
	return {
		lineCounter: e.lineCounter || t && new oo() || null,
		prettyErrors: t
	};
}
function _o(e, t = {}) {
	let { lineCounter: n, prettyErrors: r } = go(t), i = new ho(n?.addNewLine), a = new Ka(t), o = null;
	for (let t of a.compose(i.parse(e), !0, e.length)) if (!o) o = t;
	else if (o.options.logLevel !== "silent") {
		o.errors.push(new ca(t.range.slice(0, 2), "MULTIPLE_DOCS", "Source contains multiple documents; please use YAML.parseAllDocuments()"));
		break;
	}
	return r && n && (o.errors.forEach(ua(e, n)), o.warnings.forEach(ua(e, n))), o;
}
function vo(e, t, n) {
	let r;
	typeof t == "function" ? r = t : n === void 0 && t && typeof t == "object" && (n = t);
	let i = _o(e, n);
	if (!i) return null;
	if (i.warnings.forEach((e) => Br(i.options.logLevel, e)), i.errors.length > 0) {
		if (i.options.logLevel !== "silent") throw i.errors[0];
		i.errors = [];
	}
	return i.toJS(Object.assign({ reviver: r }, n));
}
//#endregion
//#region src/palettes.ts
var yo = Object.values(/* @__PURE__ */ Object.assign({ "../../custom_components/opendisplay_studio/palettes.json": jn })).map((e) => vo(String(e)))[0], bo = Object.keys(yo), xo = i.palettes, So = Object.fromEntries(bo.map((e) => [e, yo[e].colors.map((e) => e.value)])), Co = Object.fromEntries(bo.map((e) => [e, yo[e].colors])), wo = "accent", To = (e) => {
	for (let t of bo) {
		let n = yo[t].colors.find((t) => t.value === e || t.id === e);
		if (n) return n.hex;
	}
	return e.startsWith("#") ? e : void 0;
}, Eo = (e, t) => {
	let n = e === wo ? yo[t].accent : e;
	return yo[t].colors.find((e) => e.value === n || e.id === n)?.hex;
}, Do = (e) => {
	if (e === wo) return i.colors.accent;
	let t = /^gray(\d+)$/.exec(e);
	return t ? i.colors.gray(Number(t[1])) : i.colors.names[e] ?? e;
}, P = (e, t, n, r, i = !1) => ({
	id: `solum-${e}`,
	manufacturer: "SOLUM",
	name: `Newton Pro ${t}`,
	width: n,
	height: r,
	palettes: i ? ["bw"] : ["bw", "bwry"],
	defaultPalette: i ? "bw" : "bwry"
}), Oo = [
	{
		id: "seeed-e1001",
		manufacturer: "Seeed Studio",
		name: "reTerminal E1001 7.5″",
		width: 800,
		height: 480,
		palettes: ["bw"],
		defaultPalette: "bw"
	},
	{
		id: "seeed-sticky",
		manufacturer: "Seeed Studio",
		name: "reTerminal sticky 3.97″",
		width: 800,
		height: 480,
		palettes: ["bw"],
		defaultPalette: "bw"
	},
	{
		id: "seeed-xiao-7-5",
		manufacturer: "Seeed Studio",
		name: "XIAO 7.5″ ePaper kit",
		width: 800,
		height: 480,
		palettes: ["bw"],
		defaultPalette: "bw"
	},
	{
		id: "opendisplay-4-26",
		manufacturer: "OpenDisplay",
		name: "OpenDisplay 4.26″ Mono Kit",
		width: 800,
		height: 480,
		palettes: ["bw"],
		defaultPalette: "bw"
	},
	{
		id: "eink-spectra6-7-3",
		manufacturer: "E Ink",
		name: "Spectra 6 7.3″ · ED2208-GCA",
		width: 800,
		height: 480,
		palettes: ["spectra6"],
		defaultPalette: "spectra6"
	},
	{
		id: "eink-spectra6-13-3",
		manufacturer: "E Ink",
		name: "Spectra 6 13.3″ · ED2208-NCA",
		width: 1200,
		height: 1600,
		palettes: ["spectra6"],
		defaultPalette: "spectra6"
	},
	P("1-6-v", "1.6″ V", 200, 200),
	P("1-6-h", "1.6″ H", 200, 200),
	P("2-2", "2.2″", 296, 160),
	P("2-2-freezer", "2.2″ Freezer", 296, 160, !0),
	P("2-6", "2.6″", 360, 184),
	P("2-6-freezer", "2.6″ Freezer", 360, 184, !0),
	P("2-7", "2.7″", 300, 200),
	P("2-9", "2.9″", 384, 168),
	P("2-9-freezer", "2.9″ Freezer", 384, 168, !0),
	P("3-45", "3.5″ · 3.45 panel", 480, 224),
	P("3-52", "3.5″ · 3.52 panel", 384, 180),
	P("4-2", "4.2″", 400, 300),
	P("4-3", "4.3″", 522, 152),
	P("4-5", "4.5″", 480, 176),
	P("5-8", "5.8″", 792, 272),
	P("6-1", "6.1″", 648, 480),
	P("7-5", "7.5″", 800, 480),
	P("9-7", "9.7″", 672, 960),
	P("11-6", "11.6″", 640, 960),
	P("12-2", "12.2″", 768, 960),
	{
		id: "custom",
		get manufacturer() {
			return i.customDisplay.manufacturer;
		},
		get name() {
			return i.customDisplay.name;
		},
		width: 800,
		height: 480,
		palettes: bo,
		defaultPalette: "bw"
	}
], ko = (e) => Oo.find((t) => t.id === e) ?? Oo[0], Ao = (e) => e in xo, jo = Symbol("unchanged"), Mo = "transparent", No = /^\s*(-?\d+)\s*[,;\s]\s*(-?\d+)\s*$/, Po = (e) => typeof e == "object" && !!e && Object.keys(e).length === 0, Fo = {
	flags: {
		toForm: (e) => typeof e == "string" && e !== "" ? e.split(",") : [],
		fromForm: (e) => Array.isArray(e) && e.length > 0 ? e.join(",") : null
	},
	points: {
		toForm: (e) => Array.isArray(e) ? e.map((e) => String(e).replace(",", ", ")).join("\n") : "",
		fromForm: (e) => {
			if (typeof e != "string") return jo;
			let t = e.split("\n").filter((e) => e.trim() !== ""), n = [];
			for (let e of t) {
				let t = No.exec(e);
				if (!t) return jo;
				n.push([Number(t[1]), Number(t[2])]);
			}
			return n;
		}
	},
	icons: {
		toForm: (e) => Array.isArray(e) ? e.join("\n") : "",
		fromForm: (e) => typeof e == "string" ? e.split("\n").map((e) => e.trim()).filter((e) => e !== "") : jo
	},
	object: {
		toForm: (e) => e ?? {},
		fromForm: (e) => Po(e) ? null : e
	}
}, Io = (e) => e === void 0 || e === "" || Number.isNaN(e), Lo = (e, t) => {
	if (e.nullable && e.shape === "color" && t === null) return Mo;
	if (!(t === null && e.optional && !Fo[e.shape])) return Fo[e.shape]?.toForm(t) ?? t;
}, Ro = (e, t) => {
	if (e.nullable && e.shape === "color" && t === Mo) return null;
	let n = Fo[e.shape];
	return n ? n.fromForm(t) : e.optional && Io(t) ? null : t;
}, zo = {
	grid: [],
	extra: []
}, Bo = "transparent", Vo = (e, t) => t.find((t) => t.type === e.primitive.type), Ho = (e, t, n, r, i, a = !1) => ({
	label: e,
	key: t,
	value: n,
	min: r,
	max: i,
	stored: a
}), Uo = (e, t) => {
	let { width: n, height: r } = t.display, a = i.fields;
	return {
		grid: [
			Ho(a.x, "x", e.frame.x, 0, n),
			Ho(a.y, "y", e.frame.y, 0, r),
			Ho(a.width, "width", e.frame.width, 1, n),
			Ho(a.height, "height", e.frame.height, 1, r)
		],
		extra: [Ho(a.innerPadding, "padding", e.layout.padding, 0, 128)]
	};
}, Wo = (e, t) => {
	let { width: n, height: r } = t.display, a = i.fields;
	return {
		grid: [
			Ho(a.x, "x", e.x, -n, n),
			Ho(a.y, "y", e.y, -r, r),
			Ho(a.width, "width", e.width, 1, n),
			Ho(a.height, "height", e.height, 1, r)
		],
		extra: []
	};
}, Go = (e, t) => {
	let n = e.primitive;
	if (!de(n)) return zo;
	let { width: r, height: a } = t.display, o = i.fields, s = Ne(n);
	return {
		grid: [
			Ho(o.x, "x", s.x, 0, r),
			Ho(o.y, "y", s.y, 0, a),
			Ho(o.width, "width", s.width, 1, r),
			Ho(o.height, "height", s.height, 1, a)
		],
		extra: []
	};
}, Ko = (e, t, n) => {
	let r = n.display, i = e.axis === "x" ? r.width : r.height, a = e.shape === "coordinate";
	return Ho(e.label, e.key, Number(t[e.key]), a ? 0 : tt(e.min, r, 0), a ? i : tt(e.max, r, i), !0);
}, qo = (e) => e.shape === "coordinate" || e.shape === "number", Jo = (e) => qo(e) && !e.optional, Yo = (e, t, n) => {
	let r = { ...e.primitive };
	return {
		grid: t.fields.filter((e) => e.section === "layout" && Jo(e)).map((e) => Ko(e, r, n)),
		extra: []
	};
}, Xo = (e) => e.geometry === "box" || e.geometry === "line", Zo = (e, t) => {
	if (e.kind !== "primitive") return !1;
	let n = Vo(e, t);
	return n !== void 0 && Xo(n);
}, Qo = (e, t, n, r = !1) => {
	if (e.kind === "widget") return Uo(e, t);
	if (e.kind === "container") return Wo(e, t);
	let i = Vo(e, n);
	return i ? Xo(i) && !r ? Go(e, t) : Yo(e, i, t) : zo;
}, $o = (e, t) => Object.fromEntries((e.nested ?? []).map((e) => [e.key, {
	label: e.label,
	selector: ts(e, t)
}])), es = (e) => (e.options ?? []).map((t) => {
	let n = e.optionLabels?.[t];
	return n === void 0 ? t : {
		value: t,
		label: n
	};
}), ts = (e, t) => {
	switch (e.shape) {
		case "boolean": return { boolean: {} };
		case "enum": return { select: { options: es(e) } };
		case "flags": return { select: {
			options: e.options ?? [],
			multiple: !0
		} };
		case "font": return { select: {
			options: e.options ?? [],
			custom_value: !0
		} };
		case "color": return { select: { options: e.nullable ? [Bo, ...t] : t } };
		case "number": return { number: {
			min: typeof e.min == "number" ? e.min : void 0,
			max: typeof e.max == "number" ? e.max : void 0,
			step: e.decimal ? "any" : void 0,
			mode: e.decimal ? "box" : void 0
		} };
		case "entity": return { entity: {} };
		case "points":
		case "icons": return { text: { multiline: !0 } };
		case "object": return { object: { fields: $o(e, t) } };
		case "objects": return { object: {
			multiple: !0,
			label_field: e.nested?.[0]?.key,
			fields: $o(e, t)
		} };
		default: return { text: {} };
	}
}, ns = (e, t) => ({
	name: e.key,
	label: e.label,
	selector: ts(e, [...So[t], "accent"])
}), rs = (e, t, n) => (Vo(e, t)?.fields ?? []).filter((e) => e.visible !== !1 && e.section === n && (n === "appearance" || !Jo(e))), is = (e, t) => {
	let n = { ...e };
	for (let e of t?.fields ?? []) {
		if (!(e.key in n)) continue;
		let t = Ro(e, n[e.key]);
		t === jo ? delete n[e.key] : n[e.key] = t;
	}
	return n;
}, as = 180, os = 360, ss = (e) => e.type !== "debug_grid", cs = (e) => e.kind !== "primitive" || !ss(e.primitive) ? 0 : e.primitive.rotation ?? 0, ls = (e) => ({
	x: e.x + e.width / 2,
	y: e.y + e.height / 2
}), us = (e, t) => {
	let n = ls(e);
	if (!t) return n;
	let r = ls(t.box);
	return {
		x: n.x + t.pivot.x - r.x,
		y: n.y + t.pivot.y - r.y
	};
}, ds = (e, t) => ({
	x: e.width > 0 ? (t.x - e.x) / e.width * 100 : 50,
	y: e.height > 0 ? (t.y - e.y) / e.height * 100 : 50
}), fs = (e) => {
	let t = ((e + as) % os + os) % os - as;
	return t === -180 ? as : t;
}, ps = (e, t) => Math.atan2(t.y - e.y, t.x - e.x) * as / Math.PI, ms = (e, t, n, r, i) => {
	let a = e + ps(t, r) - ps(t, n);
	return fs(i ? Math.round(a / 15) * 15 : Math.round(a));
}, hs = (e) => e === 0 ? null : e, gs = (e, t) => ss(e.primitive) ? {
	...e,
	primitive: {
		...e.primitive,
		rotation: hs(t)
	}
} : e, _s = {
	position: [],
	handles: [],
	scalingBlockedBy: []
}, vs = (e, t, n) => {
	let r = e.primitive;
	if (!de(r)) return t;
	let i = t === "x" ? r.x_start > r.x_end : r.y_start > r.y_end;
	return `${t}_${(n === "start" ? !i : i) ? "start" : "end"}`;
}, ys = (e, t) => [
	...t.includes("w") ? [vs(e, "x", "start")] : [],
	...t.includes("e") ? [vs(e, "x", "end")] : [],
	...t.includes("n") ? [vs(e, "y", "start")] : [],
	...t.includes("s") ? [vs(e, "y", "end")] : []
], bs = (e) => e.geometry === "box" || e.geometry === "line", xs = (e, t) => {
	let n = new Set(Object.keys(e.expressions ?? {}));
	n.delete(En);
	let r = t.fields.filter((e) => e.section === "layout" && e.key !== "rotation" && n.has(e.key)), i = t.fields.filter((e) => e.shape === "points" && n.has(e.key)), a = [...r.filter((e) => e.shape === "coordinate"), ...i].map((e) => e.key);
	return bs(t) ? {
		position: a,
		handles: S.filter((t) => ys(e, t).some((e) => n.has(e))),
		scalingBlockedBy: []
	} : {
		position: a,
		handles: r.some((e) => e.shape !== "coordinate") || i.length > 0 ? [...S] : [],
		scalingBlockedBy: []
	};
}, Ss = (e, t) => {
	let n = ws(e, t);
	return n.position.length > 0 || n.handles.length > 0;
}, Cs = (e, t) => {
	let n = O(e.children).filter((e) => !T(e) && Ss(e, t));
	return {
		position: [],
		handles: n.length > 0 ? [...S] : [],
		scalingBlockedBy: n.map((e) => e.name)
	};
}, ws = (e, t) => {
	if (e.kind === "container") return e.grouped ? Cs(e, t) : _s;
	if (e.kind !== "primitive") return _s;
	let n = Vo(e, t);
	return n ? xs(e, n) : _s;
}, Ts = .25, Es = .95, Ds = 32, Os = 1.2, ks = {
	zoom: 1,
	panX: 0,
	panY: 0
}, As = (e, t) => ({
	...e,
	zoom: b(t, Ts, 5)
}), js = (e, t, n) => {
	let r = b(e.zoom * t, Ts, 5), i = r / e.zoom;
	return {
		zoom: r,
		panX: n.x - i * (n.x - e.panX),
		panY: n.y - i * (n.y - e.panY)
	};
}, Ms = (e, t) => js(e, t === 1 ? Os : 1 / Os, {
	x: 0,
	y: 0
}), Ns = (e, t, n) => ({
	...e,
	panX: e.panX + t,
	panY: e.panY + n
}), Ps = (e, t) => ({
	zoom: b(Es * Math.min((e.width - Ds) / t.width, (e.height - Ds) / t.height), Ts, 5),
	panX: 0,
	panY: 0
}), Fs = (e, t) => Math.abs(e.zoom - t.zoom) < .005 && Math.abs(e.panX - t.panX) < 1 && Math.abs(e.panY - t.panY) < 1, Is = (e, t, n) => {
	let r = Ps(t, n);
	return Fs(e, r) ? ks : r;
}, Ls = 16, Rs = 800, zs = (e, t) => t === 1 ? e * Ls : t === 2 ? e * Rs : e, Bs = .0032, Vs = 120, Hs = 1.2, Us = (e) => Math.exp(-e * Bs * (1 + Math.min(Hs, Math.abs(e) / Vs))), Ws = (e, t, n, r = !0) => {
	let i = zs(t.deltaY, t.deltaMode ?? 0);
	return t.ctrlKey || t.metaKey || !r ? js(e, Us(i), n) : Ns(e, -zs(t.deltaX, t.deltaMode ?? 0), -i);
}, Gs = "opendisplay_color", Ks = "opendisplay_ranges", qs = "opendisplay_font", Js = "accent", Ys = (e, t) => Gs in e ? { select: { options: [...So[t], Js] } } : e, Xs = (e) => typeof e == "object" && !!e, Zs = (e) => {
	let t = Array.isArray(e.options) ? e.options : [], n = {};
	return {
		options: t.flatMap((e) => typeof e == "string" ? [e] : !Xs(e) || typeof e.value != "string" ? [] : (typeof e.label == "string" && (n[e.value] = e.label), [e.value])),
		labels: n
	};
}, Qs = (e) => typeof e == "number" ? e : void 0, $s = (e) => {
	let t = {
		key: e.key,
		label: e.label,
		section: "appearance",
		default: e.default ?? void 0,
		optional: e.optional ? !0 : void 0,
		placeholder: e.optional ? i.common.auto : void 0
	}, { selector: n } = e;
	if ("boolean" in n) return {
		...t,
		shape: "boolean"
	};
	if (Gs in n) return e.optional ? {
		...t,
		shape: "color",
		nullable: !0,
		emptyLabel: i.common.auto
	} : {
		...t,
		shape: "color"
	};
	if (qs in n) return {
		...t,
		shape: "font"
	};
	let r = n[Ks];
	if (Xs(r)) return {
		...t,
		shape: "ranges",
		max: Qs(r.max)
	};
	let a = n.number;
	if (Xs(a)) return {
		...t,
		shape: "number",
		min: Qs(a.min),
		max: Qs(a.max),
		decimal: a.step === "any" || void 0,
		unit: typeof a.unit_of_measurement == "string" ? a.unit_of_measurement : void 0
	};
	let o = n.select;
	if (Xs(o) && o.multiple !== !0) {
		let { options: e, labels: n } = Zs(o);
		return {
			...t,
			shape: "enum",
			options: e,
			optionLabels: n
		};
	}
	let s = n.text;
	if (Xs(s)) return {
		...t,
		shape: s.multiline === !0 ? "text" : "string"
	};
}, ec = (e) => typeof e == "string" || typeof e == "number" || typeof e == "boolean" || Array.isArray(e), tc = (e) => e.default === void 0 ? e.optional ? null : "boolean" in e.selector ? !1 : "number" in e.selector ? 0 : "" : e.default, nc = (e) => Object.fromEntries(e.options.flatMap((e) => e.fields).map((e) => [e.key, tc(e)])), rc = (e, t) => {
	let n = new Set(t.options.flatMap((e) => e.fields.map((e) => e.key)));
	return Object.fromEntries(Object.entries(e).filter((e) => n.has(e[0]) && ec(e[1])));
}, ic = (e) => Object.values(e.selector).some((e) => typeof e == "object" && !!e && "multiple" in e), ac = (e, t) => {
	let n = t.map((e) => e.id);
	return ic(e) ? n : n[0] ?? "";
}, oc = (e, t) => (Array.isArray(t) ? t : [t]).filter((e) => typeof e == "string" && e !== "").map((t) => e.find((e) => e.id === t) ?? { id: t }), sc = (e, t, n, r) => {
	let i = new Set(r.perSource.map((e) => e.key));
	return e.map((e) => {
		if (e.id !== t) return e;
		let r = { id: e.id }, a = {
			...e,
			...n
		};
		for (let e of i) {
			let t = a[e];
			(typeof t == "string" && t !== "" || typeof t == "number" || typeof t == "boolean") && (r[e] = t);
		}
		return r;
	});
}, cc = 6e4, lc = (e) => e.split(".", 1)[0] ?? "", uc = (e, t) => [.../* @__PURE__ */ new Set([...Object.keys(e), ...Object.keys(t)])].filter((n) => e[n] !== t[n]), dc = (e, t, n) => {
	if (!t || !n || t === n) return !1;
	let r = uc(t, n);
	return e.allStates ? r.length > 0 : r.some((t) => e.entities.includes(t) || e.domains.includes(lc(t)));
}, fc = globalThis, pc = fc.ShadowRoot && (fc.ShadyCSS === void 0 || fc.ShadyCSS.nativeShadow) && "adoptedStyleSheets" in Document.prototype && "replace" in CSSStyleSheet.prototype, mc = Symbol(), hc = /* @__PURE__ */ new WeakMap(), gc = class {
	constructor(e, t, n) {
		if (this._$cssResult$ = !0, n !== mc) throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");
		this.cssText = e, this.t = t;
	}
	get styleSheet() {
		let e = this.o, t = this.t;
		if (pc && e === void 0) {
			let n = t !== void 0 && t.length === 1;
			n && (e = hc.get(t)), e === void 0 && ((this.o = e = new CSSStyleSheet()).replaceSync(this.cssText), n && hc.set(t, e));
		}
		return e;
	}
	toString() {
		return this.cssText;
	}
}, _c = (e) => new gc(typeof e == "string" ? e : e + "", void 0, mc), F = (e, ...t) => new gc(e.length === 1 ? e[0] : t.reduce((t, n, r) => t + ((e) => {
	if (!0 === e._$cssResult$) return e.cssText;
	if (typeof e == "number") return e;
	throw Error("Value passed to 'css' function must be a 'css' function result: " + e + ". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.");
})(n) + e[r + 1], e[0]), e, mc), vc = (e, t) => {
	if (pc) e.adoptedStyleSheets = t.map((e) => e instanceof CSSStyleSheet ? e : e.styleSheet);
	else for (let n of t) {
		let t = document.createElement("style"), r = fc.litNonce;
		r !== void 0 && t.setAttribute("nonce", r), t.textContent = n.cssText, e.appendChild(t);
	}
}, yc = pc ? (e) => e : (e) => e instanceof CSSStyleSheet ? ((e) => {
	let t = "";
	for (let n of e.cssRules) t += n.cssText;
	return _c(t);
})(e) : e, { is: bc, defineProperty: xc, getOwnPropertyDescriptor: Sc, getOwnPropertyNames: Cc, getOwnPropertySymbols: wc, getPrototypeOf: Tc } = Object, Ec = globalThis, Dc = Ec.trustedTypes, Oc = Dc ? Dc.emptyScript : "", kc = Ec.reactiveElementPolyfillSupport, Ac = (e, t) => e, jc = {
	toAttribute(e, t) {
		switch (t) {
			case Boolean:
				e = e ? Oc : null;
				break;
			case Object:
			case Array: e = e == null ? e : JSON.stringify(e);
		}
		return e;
	},
	fromAttribute(e, t) {
		let n = e;
		switch (t) {
			case Boolean:
				n = e !== null;
				break;
			case Number:
				n = e === null ? null : Number(e);
				break;
			case Object:
			case Array: try {
				n = JSON.parse(e);
			} catch {
				n = null;
			}
		}
		return n;
	}
}, Mc = (e, t) => !bc(e, t), Nc = {
	attribute: !0,
	type: String,
	converter: jc,
	reflect: !1,
	useDefault: !1,
	hasChanged: Mc
};
Symbol.metadata ??= Symbol("metadata"), Ec.litPropertyMetadata ??= /* @__PURE__ */ new WeakMap();
var Pc = class extends HTMLElement {
	static addInitializer(e) {
		this._$Ei(), (this.l ??= []).push(e);
	}
	static get observedAttributes() {
		return this.finalize(), this._$Eh && [...this._$Eh.keys()];
	}
	static createProperty(e, t = Nc) {
		if (t.state && (t.attribute = !1), this._$Ei(), this.prototype.hasOwnProperty(e) && ((t = Object.create(t)).wrapped = !0), this.elementProperties.set(e, t), !t.noAccessor) {
			let n = Symbol(), r = this.getPropertyDescriptor(e, n, t);
			r !== void 0 && xc(this.prototype, e, r);
		}
	}
	static getPropertyDescriptor(e, t, n) {
		let { get: r, set: i } = Sc(this.prototype, e) ?? {
			get() {
				return this[t];
			},
			set(e) {
				this[t] = e;
			}
		};
		return {
			get: r,
			set(t) {
				let a = r?.call(this);
				i?.call(this, t), this.requestUpdate(e, a, n);
			},
			configurable: !0,
			enumerable: !0
		};
	}
	static getPropertyOptions(e) {
		return this.elementProperties.get(e) ?? Nc;
	}
	static _$Ei() {
		if (this.hasOwnProperty(Ac("elementProperties"))) return;
		let e = Tc(this);
		e.finalize(), e.l !== void 0 && (this.l = [...e.l]), this.elementProperties = new Map(e.elementProperties);
	}
	static finalize() {
		if (this.hasOwnProperty(Ac("finalized"))) return;
		if (this.finalized = !0, this._$Ei(), this.hasOwnProperty(Ac("properties"))) {
			let e = this.properties, t = [...Cc(e), ...wc(e)];
			for (let n of t) this.createProperty(n, e[n]);
		}
		let e = this[Symbol.metadata];
		if (e !== null) {
			let t = litPropertyMetadata.get(e);
			if (t !== void 0) for (let [e, n] of t) this.elementProperties.set(e, n);
		}
		this._$Eh = /* @__PURE__ */ new Map();
		for (let [e, t] of this.elementProperties) {
			let n = this._$Eu(e, t);
			n !== void 0 && this._$Eh.set(n, e);
		}
		this.elementStyles = this.finalizeStyles(this.styles);
	}
	static finalizeStyles(e) {
		let t = [];
		if (Array.isArray(e)) {
			let n = new Set(e.flat(1 / 0).reverse());
			for (let e of n) t.unshift(yc(e));
		} else e !== void 0 && t.push(yc(e));
		return t;
	}
	static _$Eu(e, t) {
		let n = t.attribute;
		return !1 === n ? void 0 : typeof n == "string" ? n : typeof e == "string" ? e.toLowerCase() : void 0;
	}
	constructor() {
		super(), this._$Ep = void 0, this.isUpdatePending = !1, this.hasUpdated = !1, this._$Em = null, this._$Ev();
	}
	_$Ev() {
		this._$ES = new Promise((e) => this.enableUpdating = e), this._$AL = /* @__PURE__ */ new Map(), this._$E_(), this.requestUpdate(), this.constructor.l?.forEach((e) => e(this));
	}
	addController(e) {
		(this._$EO ??= /* @__PURE__ */ new Set()).add(e), this.renderRoot !== void 0 && this.isConnected && e.hostConnected?.();
	}
	removeController(e) {
		this._$EO?.delete(e);
	}
	_$E_() {
		let e = /* @__PURE__ */ new Map(), t = this.constructor.elementProperties;
		for (let n of t.keys()) this.hasOwnProperty(n) && (e.set(n, this[n]), delete this[n]);
		e.size > 0 && (this._$Ep = e);
	}
	createRenderRoot() {
		let e = this.shadowRoot ?? this.attachShadow(this.constructor.shadowRootOptions);
		return vc(e, this.constructor.elementStyles), e;
	}
	connectedCallback() {
		this.renderRoot ??= this.createRenderRoot(), this.enableUpdating(!0), this._$EO?.forEach((e) => e.hostConnected?.());
	}
	enableUpdating(e) {}
	disconnectedCallback() {
		this._$EO?.forEach((e) => e.hostDisconnected?.());
	}
	attributeChangedCallback(e, t, n) {
		this._$AK(e, n);
	}
	_$ET(e, t) {
		let n = this.constructor.elementProperties.get(e), r = this.constructor._$Eu(e, n);
		if (r !== void 0 && !0 === n.reflect) {
			let i = (n.converter?.toAttribute === void 0 ? jc : n.converter).toAttribute(t, n.type);
			this._$Em = e, i == null ? this.removeAttribute(r) : this.setAttribute(r, i), this._$Em = null;
		}
	}
	_$AK(e, t) {
		let n = this.constructor, r = n._$Eh.get(e);
		if (r !== void 0 && this._$Em !== r) {
			let e = n.getPropertyOptions(r), i = typeof e.converter == "function" ? { fromAttribute: e.converter } : e.converter?.fromAttribute === void 0 ? jc : e.converter;
			this._$Em = r;
			let a = i.fromAttribute(t, e.type);
			this[r] = a ?? this._$Ej?.get(r) ?? a, this._$Em = null;
		}
	}
	requestUpdate(e, t, n, r = !1, i) {
		if (e !== void 0) {
			let a = this.constructor;
			if (!1 === r && (i = this[e]), n ??= a.getPropertyOptions(e), !((n.hasChanged ?? Mc)(i, t) || n.useDefault && n.reflect && i === this._$Ej?.get(e) && !this.hasAttribute(a._$Eu(e, n)))) return;
			this.C(e, t, n);
		}
		!1 === this.isUpdatePending && (this._$ES = this._$EP());
	}
	C(e, t, { useDefault: n, reflect: r, wrapped: i }, a) {
		n && !(this._$Ej ??= /* @__PURE__ */ new Map()).has(e) && (this._$Ej.set(e, a ?? t ?? this[e]), !0 !== i || a !== void 0) || (this._$AL.has(e) || (this.hasUpdated || n || (t = void 0), this._$AL.set(e, t)), !0 === r && this._$Em !== e && (this._$Eq ??= /* @__PURE__ */ new Set()).add(e));
	}
	async _$EP() {
		this.isUpdatePending = !0;
		try {
			await this._$ES;
		} catch (e) {
			Promise.reject(e);
		}
		let e = this.scheduleUpdate();
		return e != null && await e, !this.isUpdatePending;
	}
	scheduleUpdate() {
		return this.performUpdate();
	}
	performUpdate() {
		if (!this.isUpdatePending) return;
		if (!this.hasUpdated) {
			if (this.renderRoot ??= this.createRenderRoot(), this._$Ep) {
				for (let [e, t] of this._$Ep) this[e] = t;
				this._$Ep = void 0;
			}
			let e = this.constructor.elementProperties;
			if (e.size > 0) for (let [t, n] of e) {
				let { wrapped: e } = n, r = this[t];
				!0 !== e || this._$AL.has(t) || r === void 0 || this.C(t, void 0, n, r);
			}
		}
		let e = !1, t = this._$AL;
		try {
			e = this.shouldUpdate(t), e ? (this.willUpdate(t), this._$EO?.forEach((e) => e.hostUpdate?.()), this.update(t)) : this._$EM();
		} catch (t) {
			throw e = !1, this._$EM(), t;
		}
		e && this._$AE(t);
	}
	willUpdate(e) {}
	_$AE(e) {
		this._$EO?.forEach((e) => e.hostUpdated?.()), this.hasUpdated || (this.hasUpdated = !0, this.firstUpdated(e)), this.updated(e);
	}
	_$EM() {
		this._$AL = /* @__PURE__ */ new Map(), this.isUpdatePending = !1;
	}
	get updateComplete() {
		return this.getUpdateComplete();
	}
	getUpdateComplete() {
		return this._$ES;
	}
	shouldUpdate(e) {
		return !0;
	}
	update(e) {
		this._$Eq &&= this._$Eq.forEach((e) => this._$ET(e, this[e])), this._$EM();
	}
	updated(e) {}
	firstUpdated(e) {}
};
Pc.elementStyles = [], Pc.shadowRootOptions = { mode: "open" }, Pc[Ac("elementProperties")] = /* @__PURE__ */ new Map(), Pc[Ac("finalized")] = /* @__PURE__ */ new Map(), kc?.({ ReactiveElement: Pc }), (Ec.reactiveElementVersions ??= []).push("2.1.2");
//#endregion
//#region node_modules/lit-html/lit-html.js
var Fc = globalThis, Ic = (e) => e, Lc = Fc.trustedTypes, Rc = Lc ? Lc.createPolicy("lit-html", { createHTML: (e) => e }) : void 0, zc = "$lit$", Bc = `lit$${Math.random().toFixed(9).slice(2)}$`, Vc = "?" + Bc, Hc = `<${Vc}>`, Uc = document, Wc = () => Uc.createComment(""), Gc = (e) => e === null || typeof e != "object" && typeof e != "function", Kc = Array.isArray, qc = (e) => Kc(e) || typeof e?.[Symbol.iterator] == "function", Jc = "[ 	\n\f\r]", Yc = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g, Xc = /-->/g, Zc = />/g, Qc = RegExp(`>|${Jc}(?:([^\\s"'>=/]+)(${Jc}*=${Jc}*(?:[^ \t\n\f\r"'\`<>=]|("|')|))|$)`, "g"), $c = /'/g, el = /"/g, tl = /^(?:script|style|textarea|title)$/i, nl = (e) => (t, ...n) => ({
	_$litType$: e,
	strings: t,
	values: n
}), I = nl(1), rl = nl(2), il = Symbol.for("lit-noChange"), L = Symbol.for("lit-nothing"), al = /* @__PURE__ */ new WeakMap(), ol = Uc.createTreeWalker(Uc, 129);
function sl(e, t) {
	if (!Kc(e) || !e.hasOwnProperty("raw")) throw Error("invalid template strings array");
	return Rc === void 0 ? t : Rc.createHTML(t);
}
var cl = (e, t) => {
	let n = e.length - 1, r = [], i, a = t === 2 ? "<svg>" : t === 3 ? "<math>" : "", o = Yc;
	for (let t = 0; t < n; t++) {
		let n = e[t], s, c, l = -1, u = 0;
		for (; u < n.length && (o.lastIndex = u, c = o.exec(n), c !== null);) u = o.lastIndex, o === Yc ? c[1] === "!--" ? o = Xc : c[1] === void 0 ? c[2] === void 0 ? c[3] !== void 0 && (o = Qc) : (tl.test(c[2]) && (i = RegExp("</" + c[2], "g")), o = Qc) : o = Zc : o === Qc ? c[0] === ">" ? (o = i ?? Yc, l = -1) : c[1] === void 0 ? l = -2 : (l = o.lastIndex - c[2].length, s = c[1], o = c[3] === void 0 ? Qc : c[3] === "\"" ? el : $c) : o === el || o === $c ? o = Qc : o === Xc || o === Zc ? o = Yc : (o = Qc, i = void 0);
		let d = o === Qc && e[t + 1].startsWith("/>") ? " " : "";
		a += o === Yc ? n + Hc : l >= 0 ? (r.push(s), n.slice(0, l) + zc + n.slice(l) + Bc + d) : n + Bc + (l === -2 ? t : d);
	}
	return [sl(e, a + (e[n] || "<?>") + (t === 2 ? "</svg>" : t === 3 ? "</math>" : "")), r];
}, ll = class e {
	constructor({ strings: t, _$litType$: n }, r) {
		let i;
		this.parts = [];
		let a = 0, o = 0, s = t.length - 1, c = this.parts, [l, u] = cl(t, n);
		if (this.el = e.createElement(l, r), ol.currentNode = this.el.content, n === 2 || n === 3) {
			let e = this.el.content.firstChild;
			e.replaceWith(...e.childNodes);
		}
		for (; (i = ol.nextNode()) !== null && c.length < s;) {
			if (i.nodeType === 1) {
				if (i.hasAttributes()) for (let e of i.getAttributeNames()) if (e.endsWith(zc)) {
					let t = u[o++], n = i.getAttribute(e).split(Bc), r = /([.?@])?(.*)/.exec(t);
					c.push({
						type: 1,
						index: a,
						name: r[2],
						strings: n,
						ctor: r[1] === "." ? ml : r[1] === "?" ? hl : r[1] === "@" ? gl : pl
					}), i.removeAttribute(e);
				} else e.startsWith(Bc) && (c.push({
					type: 6,
					index: a
				}), i.removeAttribute(e));
				if (tl.test(i.tagName)) {
					let e = i.textContent.split(Bc), t = e.length - 1;
					if (t > 0) {
						i.textContent = Lc ? Lc.emptyScript : "";
						for (let n = 0; n < t; n++) i.append(e[n], Wc()), ol.nextNode(), c.push({
							type: 2,
							index: ++a
						});
						i.append(e[t], Wc());
					}
				}
			} else if (i.nodeType === 8) {
				if (i.data === Vc) c.push({
					type: 2,
					index: a
				});
				else {
					let e = -1;
					for (; (e = i.data.indexOf(Bc, e + 1)) !== -1;) c.push({
						type: 7,
						index: a
					}), e += Bc.length - 1;
				}
			}
			a++;
		}
	}
	static createElement(e, t) {
		let n = Uc.createElement("template");
		return n.innerHTML = e, n;
	}
};
function ul(e, t, n = e, r) {
	if (t === il) return t;
	let i = r === void 0 ? n._$Cl : n._$Co?.[r], a = Gc(t) ? void 0 : t._$litDirective$;
	return i?.constructor !== a && (i?._$AO?.(!1), a === void 0 ? i = void 0 : (i = new a(e), i._$AT(e, n, r)), r === void 0 ? n._$Cl = i : (n._$Co ??= [])[r] = i), i !== void 0 && (t = ul(e, i._$AS(e, t.values), i, r)), t;
}
var dl = class {
	constructor(e, t) {
		this._$AV = [], this._$AN = void 0, this._$AD = e, this._$AM = t;
	}
	get parentNode() {
		return this._$AM.parentNode;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	u(e) {
		let { el: { content: t }, parts: n } = this._$AD, r = (e?.creationScope ?? Uc).importNode(t, !0);
		ol.currentNode = r;
		let i = ol.nextNode(), a = 0, o = 0, s = n[0];
		for (; s !== void 0;) {
			if (a === s.index) {
				let t;
				s.type === 2 ? t = new fl(i, i.nextSibling, this, e) : s.type === 1 ? t = new s.ctor(i, s.name, s.strings, this, e) : s.type === 6 && (t = new _l(i, this, e)), this._$AV.push(t), s = n[++o];
			}
			a !== s?.index && (i = ol.nextNode(), a++);
		}
		return ol.currentNode = Uc, r;
	}
	p(e) {
		let t = 0;
		for (let n of this._$AV) n !== void 0 && (n.strings === void 0 ? n._$AI(e[t]) : (n._$AI(e, n, t), t += n.strings.length - 2)), t++;
	}
}, fl = class e {
	get _$AU() {
		return this._$AM?._$AU ?? this._$Cv;
	}
	constructor(e, t, n, r) {
		this.type = 2, this._$AH = L, this._$AN = void 0, this._$AA = e, this._$AB = t, this._$AM = n, this.options = r, this._$Cv = r?.isConnected ?? !0;
	}
	get parentNode() {
		let e = this._$AA.parentNode, t = this._$AM;
		return t !== void 0 && e?.nodeType === 11 && (e = t.parentNode), e;
	}
	get startNode() {
		return this._$AA;
	}
	get endNode() {
		return this._$AB;
	}
	_$AI(e, t = this) {
		e = ul(this, e, t), Gc(e) ? e === L || e == null || e === "" ? (this._$AH !== L && this._$AR(), this._$AH = L) : e !== this._$AH && e !== il && this._(e) : e._$litType$ === void 0 ? e.nodeType === void 0 ? qc(e) ? this.k(e) : this._(e) : this.T(e) : this.$(e);
	}
	O(e) {
		return this._$AA.parentNode.insertBefore(e, this._$AB);
	}
	T(e) {
		this._$AH !== e && (this._$AR(), this._$AH = this.O(e));
	}
	_(e) {
		this._$AH !== L && Gc(this._$AH) ? this._$AA.nextSibling.data = e : this.T(Uc.createTextNode(e)), this._$AH = e;
	}
	$(e) {
		let { values: t, _$litType$: n } = e, r = typeof n == "number" ? this._$AC(e) : (n.el === void 0 && (n.el = ll.createElement(sl(n.h, n.h[0]), this.options)), n);
		if (this._$AH?._$AD === r) this._$AH.p(t);
		else {
			let e = new dl(r, this), n = e.u(this.options);
			e.p(t), this.T(n), this._$AH = e;
		}
	}
	_$AC(e) {
		let t = al.get(e.strings);
		return t === void 0 && al.set(e.strings, t = new ll(e)), t;
	}
	k(t) {
		Kc(this._$AH) || (this._$AH = [], this._$AR());
		let n = this._$AH, r, i = 0;
		for (let a of t) i === n.length ? n.push(r = new e(this.O(Wc()), this.O(Wc()), this, this.options)) : r = n[i], r._$AI(a), i++;
		i < n.length && (this._$AR(r && r._$AB.nextSibling, i), n.length = i);
	}
	_$AR(e = this._$AA.nextSibling, t) {
		for (this._$AP?.(!1, !0, t); e !== this._$AB;) {
			let t = Ic(e).nextSibling;
			Ic(e).remove(), e = t;
		}
	}
	setConnected(e) {
		this._$AM === void 0 && (this._$Cv = e, this._$AP?.(e));
	}
}, pl = class {
	get tagName() {
		return this.element.tagName;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	constructor(e, t, n, r, i) {
		this.type = 1, this._$AH = L, this._$AN = void 0, this.element = e, this.name = t, this._$AM = r, this.options = i, n.length > 2 || n[0] !== "" || n[1] !== "" ? (this._$AH = Array(n.length - 1).fill(/* @__PURE__ */ new String()), this.strings = n) : this._$AH = L;
	}
	_$AI(e, t = this, n, r) {
		let i = this.strings, a = !1;
		if (i === void 0) e = ul(this, e, t, 0), a = !Gc(e) || e !== this._$AH && e !== il, a && (this._$AH = e);
		else {
			let r = e, o, s;
			for (e = i[0], o = 0; o < i.length - 1; o++) s = ul(this, r[n + o], t, o), s === il && (s = this._$AH[o]), a ||= !Gc(s) || s !== this._$AH[o], s === L ? e = L : e !== L && (e += (s ?? "") + i[o + 1]), this._$AH[o] = s;
		}
		a && !r && this.j(e);
	}
	j(e) {
		e === L ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, e ?? "");
	}
}, ml = class extends pl {
	constructor() {
		super(...arguments), this.type = 3;
	}
	j(e) {
		this.element[this.name] = e === L ? void 0 : e;
	}
}, hl = class extends pl {
	constructor() {
		super(...arguments), this.type = 4;
	}
	j(e) {
		this.element.toggleAttribute(this.name, !!e && e !== L);
	}
}, gl = class extends pl {
	constructor(e, t, n, r, i) {
		super(e, t, n, r, i), this.type = 5;
	}
	_$AI(e, t = this) {
		if ((e = ul(this, e, t, 0) ?? L) === il) return;
		let n = this._$AH, r = e === L && n !== L || e.capture !== n.capture || e.once !== n.once || e.passive !== n.passive, i = e !== L && (n === L || r);
		r && this.element.removeEventListener(this.name, this, n), i && this.element.addEventListener(this.name, this, e), this._$AH = e;
	}
	handleEvent(e) {
		typeof this._$AH == "function" ? this._$AH.call(this.options?.host ?? this.element, e) : this._$AH.handleEvent(e);
	}
}, _l = class {
	constructor(e, t, n) {
		this.element = e, this.type = 6, this._$AN = void 0, this._$AM = t, this.options = n;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	_$AI(e) {
		ul(this, e);
	}
}, vl = {
	M: zc,
	P: Bc,
	A: Vc,
	C: 1,
	L: cl,
	R: dl,
	D: qc,
	V: ul,
	I: fl,
	H: pl,
	N: hl,
	U: gl,
	B: ml,
	F: _l
}, yl = Fc.litHtmlPolyfillSupport;
yl?.(ll, fl), (Fc.litHtmlVersions ??= []).push("3.3.3");
var bl = (e, t, n) => {
	let r = n?.renderBefore ?? t, i = r._$litPart$;
	if (i === void 0) {
		let e = n?.renderBefore ?? null;
		r._$litPart$ = i = new fl(t.insertBefore(Wc(), e), e, void 0, n ?? {});
	}
	return i._$AI(e), i;
}, xl = globalThis, R = class extends Pc {
	constructor() {
		super(...arguments), this.renderOptions = { host: this }, this._$Do = void 0;
	}
	createRenderRoot() {
		let e = super.createRenderRoot();
		return this.renderOptions.renderBefore ??= e.firstChild, e;
	}
	update(e) {
		let t = this.render();
		this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(e), this._$Do = bl(t, this.renderRoot, this.renderOptions);
	}
	connectedCallback() {
		super.connectedCallback(), this._$Do?.setConnected(!0);
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this._$Do?.setConnected(!1);
	}
	render() {
		return il;
	}
};
R._$litElement$ = !0, R.finalized = !0, xl.litElementHydrateSupport?.({ LitElement: R });
var Sl = xl.litElementPolyfillSupport;
Sl?.({ LitElement: R }), (xl.litElementVersions ??= []).push("4.2.2");
//#endregion
//#region node_modules/@lit/reactive-element/decorators/custom-element.js
var z = (e) => (t, n) => {
	n === void 0 ? customElements.define(e, t) : n.addInitializer(() => {
		customElements.define(e, t);
	});
}, Cl = {
	attribute: !0,
	type: String,
	converter: jc,
	reflect: !1,
	hasChanged: Mc
}, wl = (e = Cl, t, n) => {
	let { kind: r, metadata: i } = n, a = globalThis.litPropertyMetadata.get(i);
	if (a === void 0 && globalThis.litPropertyMetadata.set(i, a = /* @__PURE__ */ new Map()), r === "setter" && ((e = Object.create(e)).wrapped = !0), a.set(n.name, e), r === "accessor") {
		let { name: r } = n;
		return {
			set(n) {
				let i = t.get.call(this);
				t.set.call(this, n), this.requestUpdate(r, i, e, !0, n);
			},
			init(t) {
				return t !== void 0 && this.C(r, void 0, e, t), t;
			}
		};
	}
	if (r === "setter") {
		let { name: r } = n;
		return function(n) {
			let i = this[r];
			t.call(this, n), this.requestUpdate(r, i, e, !0, n);
		};
	}
	throw Error("Unsupported decorator location: " + r);
};
function B(e) {
	return (t, n) => typeof n == "object" ? wl(e, t, n) : ((e, t, n) => {
		let r = t.hasOwnProperty(n);
		return t.constructor.createProperty(n, e), r ? Object.getOwnPropertyDescriptor(t, n) : void 0;
	})(e, t, n);
}
//#endregion
//#region node_modules/@lit/reactive-element/decorators/state.js
function V(e) {
	return B({
		...e,
		state: !0,
		attribute: !1
	});
}
//#endregion
//#region node_modules/@lit/reactive-element/decorators/base.js
var Tl = (e, t, n) => (n.configurable = !0, n.enumerable = !0, Reflect.decorate && typeof t != "object" && Object.defineProperty(e, t, n), n);
//#endregion
//#region node_modules/@lit/reactive-element/decorators/query.js
function El(e, t) {
	return (n, r, i) => {
		let a = (t) => t.renderRoot?.querySelector(e) ?? null;
		if (t) {
			let { get: e, set: t } = typeof r == "object" ? n : i ?? (() => {
				let e = Symbol();
				return {
					get() {
						return this[e];
					},
					set(t) {
						this[e] = t;
					}
				};
			})();
			return Tl(n, r, { get() {
				let n = e.call(this);
				return n === void 0 && (n = a(this), (n !== null || this.hasUpdated) && t.call(this, n)), n;
			} });
		}
		return Tl(n, r, { get() {
			return a(this);
		} });
	};
}
//#endregion
//#region node_modules/lit-html/directive.js
var Dl = {
	ATTRIBUTE: 1,
	CHILD: 2,
	PROPERTY: 3,
	BOOLEAN_ATTRIBUTE: 4,
	EVENT: 5,
	ELEMENT: 6
}, Ol = (e) => (...t) => ({
	_$litDirective$: e,
	values: t
}), kl = class {
	constructor(e) {}
	get _$AU() {
		return this._$AM._$AU;
	}
	_$AT(e, t, n) {
		this._$Ct = e, this._$AM = t, this._$Ci = n;
	}
	_$AS(e, t) {
		return this.update(e, t);
	}
	update(e, t) {
		return this.render(...t);
	}
}, Al = "important", jl = " !" + Al, H = Ol(class extends kl {
	constructor(e) {
		if (super(e), e.type !== Dl.ATTRIBUTE || e.name !== "style" || e.strings?.length > 2) throw Error("The `styleMap` directive must be used in the `style` attribute and must be the only part in the attribute.");
	}
	render(e) {
		return Object.keys(e).reduce((t, n) => {
			let r = e[n];
			return r == null ? t : t + `${n = n.includes("-") ? n : n.replace(/(?:^(webkit|moz|ms|o)|)(?=[A-Z])/g, "-$&").toLowerCase()}:${r};`;
		}, "");
	}
	update(e, [t]) {
		let { style: n } = e.element;
		if (this.ft === void 0) return this.ft = new Set(Object.keys(t)), this.render(t);
		for (let e of this.ft) t[e] ?? (this.ft.delete(e), e.includes("-") ? n.removeProperty(e) : n[e] = null);
		for (let e in t) {
			let r = t[e];
			if (r != null) {
				this.ft.add(e);
				let t = typeof r == "string" && r.endsWith(jl);
				e.includes("-") || t ? n.setProperty(e, t ? r.slice(0, -11) : r, t ? Al : "") : n[e] = r;
			}
		}
		return il;
	}
}), Ml = (e, t, n, r, i, a) => {
	let o = e.primitive, s = a?.fields.find((e) => e.key === t);
	if (s?.shape === "coordinate") {
		let i = C(e), a = { ...o }, c = Number(Reflect.get(a, t)), l = s.axis === "x", u = (l ? i.x : i.y) - c, [d, f] = _t(l ? r.x : r.y, l ? r.width : r.height, l ? i.width : i.height);
		Object.assign(o, { [t]: b(n, d - u, f - u) });
		return;
	}
	if (s?.shape === "number" && s.section === "layout") {
		let e = tt(s.min, i, n), r = tt(s.max, i, n);
		Object.assign(o, { [t]: b(n, e, r) });
	}
}, Nl = (e, t, n, r, i) => {
	t === "x" && (e.x = b(n, ..._t(r.x, r.width, e.width))), t === "y" && (e.y = b(n, ..._t(r.y, r.height, e.height))), t === "width" && (e.width = b(n, 1, $e(i.width))), t === "height" && (e.height = b(n, 1, $e(i.height)));
}, Pl = (e, t, n, r, i) => {
	if (t === "x") {
		let t = e.x_end - e.x_start;
		e.x_start = b(n, ..._t(r.x, r.width, t + 1)), e.x_end = e.x_start + t;
	}
	if (t === "y") {
		let t = e.y_end - e.y_start;
		e.y_start = b(n, ..._t(r.y, r.height, t + 1)), e.y_end = e.y_start + t;
	}
	t === "width" && (e.x_end = b(e.x_start + Math.max(1, n) - 1, e.x_start + 1, e.x_start + $e(i.width) - 1)), t === "height" && (e.y_end = b(e.y_start + Math.max(1, n) - 1, e.y_start + 1, e.y_start + $e(i.height) - 1));
}, Fl = (e, t, n, r, i) => {
	let a = mt(r);
	if (e.kind === "widget") {
		t === "padding" && (e.layout.padding = b(n, 0, 128)), Nl(e.frame, t, n, a, r.display);
		return;
	}
	if (e.kind === "container") {
		let o = {
			width: e.width,
			height: e.height
		};
		Nl(e, t, n, a, r.display), e.grouped && pt(e, e.width / Math.max(1, o.width), e.height / Math.max(1, o.height), i, r.display);
		return;
	}
	let o = e.primitive;
	de(o) ? Pl(o, t, n, a, r.display) : Ml(e, t, n, a, r.display, Vo(e, i));
}, Il = (e, t, n, r, i) => {
	let a = E(e.items, t);
	if (!a || a.item.locked) return;
	let { item: o, offset: s } = a;
	w(o, s.x, s.y), Fl(o, n, Ll(n, r, s), e, i), w(o, -s.x, -s.y);
}, Ll = (e, t, n) => e === "x" ? t + n.x : e === "y" ? t + n.y : t, Rl = (e) => e.items.forEach((t) => gt(t, e)), zl = (e, t, n) => {
	t === "padding" && (e.display.padding = b(n, 0, Math.floor((Math.min(e.display.width, e.display.height) - 1) / 2))), t === "snapSize" && (e.display.snapSize = b(n, 1, 256)), Rl(e);
}, Bl = (e, t) => {
	So[e.display.palette].includes(t) && (e.display.background = t);
}, Vl = (e, t, n) => {
	let r = D(e.items, t);
	r && (r[n] = !r[n]);
}, Hl = (e, t) => {
	Ft(e, t);
}, Ul = (e, t, n, r) => {
	if (r === "inside") {
		Pt(e, t, n || void 0, w);
		return;
	}
	zt(e, t, n, r, w);
}, Wl = (e, t, n) => {
	let r = D(e.items, t), i = n.trim();
	r && i && (r.name = i.slice(0, 100));
}, Gl = (e, t, n) => {
	let r = D(e.items, t);
	r?.kind === "widget" && (r.widget.options = {
		...r.widget.options,
		...n
	});
}, Kl = (e, t, n, r) => {
	let i = D(e.items, t);
	i?.kind === "widget" && (i.widget.sources = {
		...i.widget.sources,
		[n]: r
	});
}, ql = (e, t, n, r, i) => {
	let a = E(e.items, t);
	if (a?.item.kind !== "primitive" || a.item.locked) return;
	let o = a.item, s = ["x", "y"].some((e) => o.expressions?.[e]);
	if (n === "anchor" && typeof r == "string" && !s) {
		Pe(o.primitive, r, i);
		return;
	}
	o.primitive = {
		...o.primitive,
		[n]: r
	};
}, Jl = (e, t, n) => {
	let r = D(e.items, t);
	if (!(r?.kind !== "primitive" || r.locked) && (r.primitive = {
		...r.primitive,
		...n
	}, r.expressions)) {
		for (let e of Object.keys(n)) delete r.expressions[e];
		Object.keys(r.expressions).length === 0 && delete r.expressions;
	}
}, Yl = (e, t, n, r) => {
	let i = D(e.items, t);
	if (i?.kind !== "primitive") return;
	let a = is(n, Vo(i, r));
	i.primitive = {
		...i.primitive,
		...a
	};
}, Xl = (e, t, n, r) => {
	let i = mt(r), a = Math.min(e.layout.defaultSize?.width ?? 240, i.width), o = Math.min(e.layout.defaultSize?.height ?? 144, i.height);
	return {
		id: y(),
		name: _(O(r.items), e.id),
		kind: "widget",
		locked: !1,
		hidden: !1,
		widget: {
			type: e.id,
			version: e.version,
			sources: Object.fromEntries(e.sources.map((e) => [e.key, []])),
			options: nc(e)
		},
		frame: {
			x: b(Math.round(t - a / 2), i.x, i.x + i.width - a),
			y: b(Math.round(n - o / 2), i.y, i.y + i.height - o),
			width: a,
			height: o
		},
		layout: { padding: 0 }
	};
}, Zl = (e, t, n, r, i) => {
	let { width: a, height: o } = i.display, s = ot(e.find((e) => e.type === t.trim()), {
		x: Math.round(a / 2),
		y: Math.round(o / 2),
		displayWidth: a,
		displayHeight: o
	});
	if (!s) return;
	let c = {
		id: y(),
		name: _(O(i.items), s.type),
		kind: "primitive",
		locked: !1,
		hidden: !1,
		primitive: s
	}, l = C(c);
	return w(c, Math.round(n - (l.x + l.width / 2)), Math.round(r - (l.y + l.height / 2))), gt(c, i), c;
}, Ql = (e, t) => {
	let n = mt(e), r = O(e.items).length * Math.max(e.display.snapSize, 5) * 3 % Math.max(1, Math.min(n.width, n.height) / 3);
	return {
		x: ht(n.x + Math.min(24 + r, Math.max(0, n.width - 1)), e, t),
		y: ht(n.y + Math.min(24 + r, Math.max(0, n.height - 1)), e, t)
	};
}, $l = (e, t) => {
	if (t === "visible") return !e.hidden;
	if (e.kind === "primitive") return Object.entries(e.primitive).find(([e]) => e === t)?.[1];
}, eu = (e, t, n, r) => {
	let i = D(e.items, t);
	if (!i || i.locked) return;
	let a = { ...i.expressions };
	r === null ? delete a[n] : a[n] = r ?? An($l(i, n)), Object.keys(a).length === 0 ? delete i.expressions : i.expressions = a;
}, tu = {
	align: {
		selection: 2,
		parent: 1
	},
	distribute: {
		selection: 3,
		parent: 2
	}
}, nu = (e, t) => t === 1 ? "parent" : e, ru = {
	left: {
		axis: "x",
		fraction: 0
	},
	center: {
		axis: "x",
		fraction: .5
	},
	right: {
		axis: "x",
		fraction: 1
	},
	top: {
		axis: "y",
		fraction: 0
	},
	middle: {
		axis: "y",
		fraction: .5
	},
	bottom: {
		axis: "y",
		fraction: 1
	}
}, iu = (e, t) => t === "x" ? e.x : e.y, au = (e, t) => t === "x" ? e.width : e.height, ou = (e, t) => iu(e, t) + au(e, t), su = (e, t, n) => ({
	id: e,
	dx: t === "x" ? n : 0,
	dy: t === "y" ? n : 0
}), cu = (e, t) => {
	let { parent: n, offset: r } = t;
	return n ? {
		x: r.x,
		y: r.y,
		width: n.width,
		height: n.height
	} : mt(e);
}, lu = (e, t, n) => {
	let r = new Set(t);
	return [...r].flatMap((t) => {
		let i = E(e.items, t);
		return !i || i.item.locked || !n.movable(i.item) || uu(e, t, r) ? [] : [{
			id: t,
			box: jt(C(i.item, n.measure(i.item)), i.offset),
			area: cu(e, i)
		}];
	});
}, uu = (e, t, n) => {
	let r = E(e.items, t)?.parent;
	for (; r;) {
		if (n.has(r.id)) return !0;
		r = E(e.items, r.id)?.parent;
	}
	return !1;
}, du = (e) => e.filter((e) => e.dx !== 0 || e.dy !== 0), fu = (e, t, n, r) => {
	let i = lu(e, t, r), a = nu(r.target, i.length);
	if (i.length < tu.align[a]) return [];
	let { axis: o, fraction: s } = ru[n], c = $t(i.map((e) => e.box));
	return du(i.map((e) => {
		let t = a === "parent" ? e.area : c, n = au(t, o) - au(e.box, o), r = iu(t, o) + n * s;
		return su(e.id, o, Math.round(r - iu(e.box, o)));
	}));
}, pu = (e, t) => {
	let [n, ...r] = t.map((e) => e.area);
	return r.every((e) => e.x === n.x && e.y === n.y && e.width === n.width && e.height === n.height) ? n : mt(e);
}, mu = (e, t, n, r) => {
	let i = lu(e, t, r);
	if (i.length < tu.distribute[r.target]) return [];
	let a = n === "horizontal" ? "x" : "y", o = [...i].sort((e, t) => iu(e.box, a) - iu(t.box, a) || ou(e.box, a) - ou(t.box, a)), s = r.target === "parent" ? pu(e, i) : $t(i.map((e) => e.box)), c = o.reduce((e, t) => e + au(t.box, a), 0), l = (au(s, a) - c) / (o.length - 1), u = 0;
	return du(o.map((e, t) => {
		let n = Math.round(iu(s, a) + u + l * t);
		return u += au(e.box, a), su(e.id, a, n - iu(e.box, a));
	}));
}, hu = (e, t) => {
	for (let n of t) {
		let t = E(e.items, n.id);
		t && w(t.item, n.dx, n.dy);
	}
}, gu = (e) => ({
	canUndo: !1,
	canRedo: !1,
	item: e,
	targets: [e],
	canGroup: e.kind === "container" && !e.grouped,
	canUngroup: e.kind === "container" && e.grouped,
	canEnter: e.kind === "container" && e.grouped
}), _u = (e) => e.targets ?? (e.item ? [e.item] : []), vu = (e) => _u(e).length > 0, yu = (e) => _u(e).filter((e) => !e.locked).length, bu = (e) => {
	let t = yu(e), n = nu(e.alignTo ?? "selection", t);
	return t >= tu.align[n];
}, xu = (e) => yu(e) >= tu.distribute[e.alignTo ?? "selection"], Su = (e, t) => {
	let n = _u(e).map((e) => e.id);
	n.length > 0 && t(n);
}, Cu = {
	left: {
		key: "ArrowLeft",
		icon: "mdi:arrow-left"
	},
	right: {
		key: "ArrowRight",
		icon: "mdi:arrow-right"
	},
	up: {
		key: "ArrowUp",
		icon: "mdi:arrow-up"
	},
	down: {
		key: "ArrowDown",
		icon: "mdi:arrow-down"
	}
}, wu = () => Object.keys(Cu).flatMap((e) => [!1, !0].map((t) => ({
	id: t ? `nudge-${e}-snap` : `nudge-${e}`,
	group: "arrange",
	label: () => i.commands.nudge[e],
	icon: () => Cu[e].icon,
	shortcuts: [{
		key: Cu[e].key,
		shift: t
	}],
	isEnabled: vu,
	isRelevant: () => !1,
	run: (n, r) => Su(n, (n) => r.nudge(n, e, t))
}))), Tu = {
	left: "mdi:align-horizontal-left",
	center: "mdi:align-horizontal-center",
	right: "mdi:align-horizontal-right",
	top: "mdi:align-vertical-top",
	middle: "mdi:align-vertical-center",
	bottom: "mdi:align-vertical-bottom"
}, Eu = {
	horizontal: "mdi:arrow-expand-horizontal",
	vertical: "mdi:arrow-expand-vertical"
}, Du = () => Object.keys(Tu).map((e) => ({
	id: `align-${e}`,
	group: "arrange",
	label: () => i.commands.align[e],
	icon: () => Tu[e],
	shortcuts: [],
	isEnabled: bu,
	run: (t, n) => Su(t, (t) => n.align(t, e))
})), Ou = () => Object.keys(Eu).map((e) => ({
	id: `distribute-${e}`,
	group: "arrange",
	label: () => i.commands.distribute[e],
	icon: () => Eu[e],
	shortcuts: [],
	isEnabled: xu,
	run: (t, n) => Su(t, (t) => n.distribute(t, e))
})), ku = [
	{
		id: "undo",
		group: "history",
		label: () => i.commands.undo,
		icon: () => "mdi:undo",
		shortcuts: [{
			key: "z",
			mod: !0
		}],
		isEnabled: (e) => e.canUndo,
		run: (e, t) => t.undo()
	},
	{
		id: "redo",
		group: "history",
		label: () => i.commands.redo,
		icon: () => "mdi:redo",
		shortcuts: [{
			key: "z",
			mod: !0,
			shift: !0
		}, {
			key: "y",
			mod: !0
		}],
		isEnabled: (e) => e.canRedo,
		run: (e, t) => t.redo()
	},
	{
		id: "delete-item",
		group: "edit",
		label: () => i.commands.delete,
		icon: () => "mdi:delete-outline",
		shortcuts: [{ key: "Delete" }, { key: "Backspace" }],
		isEnabled: vu,
		run: (e, t) => Su(e, (e) => t.requestDelete(e))
	},
	{
		id: "toggle-hidden",
		group: "edit",
		label: ({ item: e }) => e?.hidden ? i.commands.show : i.commands.hide,
		icon: ({ item: e }) => e?.hidden ? "mdi:eye-off-outline" : "mdi:eye-outline",
		shortcuts: [],
		isEnabled: vu,
		run: (e, t) => Su(e, (e) => t.toggleFlag(e, "hidden"))
	},
	{
		id: "toggle-locked",
		group: "edit",
		label: ({ item: e }) => e?.locked ? i.commands.unlock : i.commands.lock,
		icon: ({ item: e }) => e?.locked ? "mdi:lock" : "mdi:lock-open-variant-outline",
		shortcuts: [],
		isEnabled: vu,
		run: (e, t) => Su(e, (e) => t.toggleFlag(e, "locked"))
	},
	{
		id: "copy",
		group: "edit",
		label: () => i.commands.copy,
		icon: () => "mdi:content-copy",
		shortcuts: [{
			key: "c",
			mod: !0
		}],
		isEnabled: vu,
		run: (e, t) => Su(e, (e) => t.copy(e))
	},
	{
		id: "cut",
		group: "edit",
		label: () => i.commands.cut,
		icon: () => "mdi:content-cut",
		shortcuts: [{
			key: "x",
			mod: !0
		}],
		isEnabled: vu,
		run: (e, t) => Su(e, (e) => t.cut(e))
	},
	{
		id: "paste",
		group: "edit",
		label: () => i.commands.paste,
		icon: () => "mdi:content-paste",
		shortcuts: [{
			key: "v",
			mod: !0
		}],
		isEnabled: (e) => !!e.canPaste,
		run: (e, t) => t.paste()
	},
	{
		id: "paste-here",
		group: "edit",
		label: () => i.commands.pasteHere,
		icon: () => "mdi:content-paste",
		shortcuts: [],
		isEnabled: (e) => !!e.canPaste,
		run: (e, t) => t.pasteHere()
	},
	{
		id: "duplicate",
		group: "edit",
		label: () => i.commands.duplicate,
		icon: () => "mdi:content-duplicate",
		shortcuts: [{
			key: "d",
			mod: !0
		}],
		isEnabled: vu,
		run: (e, t) => Su(e, (e) => t.duplicate(e))
	},
	{
		id: "rename",
		group: "edit",
		label: () => i.commands.rename,
		icon: () => "mdi:pencil-outline",
		shortcuts: [{ key: "F2" }],
		isEnabled: (e) => e.item !== void 0,
		run: ({ item: e }, t) => {
			e && t.rename(e.id);
		}
	},
	{
		id: "bring-to-front",
		group: "arrange",
		label: () => i.commands.bringToFront,
		icon: () => "mdi:arrange-bring-to-front",
		shortcuts: [],
		isEnabled: vu,
		run: (e, t) => Su(e, (e) => t.arrange(e, "front"))
	},
	{
		id: "send-to-back",
		group: "arrange",
		label: () => i.commands.sendToBack,
		icon: () => "mdi:arrange-send-to-back",
		shortcuts: [],
		isEnabled: vu,
		run: (e, t) => Su(e, (e) => t.arrange(e, "back"))
	},
	{
		id: "move-up",
		group: "arrange",
		label: () => i.commands.moveUp,
		icon: () => "mdi:arrow-up",
		shortcuts: [],
		isEnabled: vu,
		run: (e, t) => Su(e, (e) => t.arrange(e, "up"))
	},
	{
		id: "move-down",
		group: "arrange",
		label: () => i.commands.moveDown,
		icon: () => "mdi:arrow-down",
		shortcuts: [],
		isEnabled: vu,
		run: (e, t) => Su(e, (e) => t.arrange(e, "down"))
	},
	...Du(),
	...Ou(),
	...wu(),
	{
		id: "group",
		group: "group",
		label: () => i.commands.group,
		icon: () => "mdi:group",
		shortcuts: [{
			key: "g",
			mod: !0
		}],
		isEnabled: (e) => !!e.canGroup,
		isRelevant: (e) => !!e.canGroup,
		run: (e, t) => Su(e, (e) => t.group(e))
	},
	{
		id: "ungroup",
		group: "group",
		label: () => i.commands.ungroup,
		icon: () => "mdi:ungroup",
		shortcuts: [{
			key: "g",
			mod: !0,
			shift: !0
		}],
		isEnabled: (e) => !!e.canUngroup,
		isRelevant: (e) => !!e.canUngroup,
		run: ({ item: e }, t) => {
			e && t.ungroup(e.id);
		}
	},
	{
		id: "enter-group",
		group: "group",
		label: () => i.commands.enterGroup,
		icon: () => "mdi:login-variant",
		shortcuts: [{ key: "Enter" }],
		isEnabled: (e) => !!e.canEnter,
		isRelevant: (e) => !!e.canEnter,
		run: ({ item: e }, t) => {
			e && t.enterGroup(e.id);
		}
	},
	{
		id: "exit-group",
		group: "group",
		label: () => i.commands.exitGroup,
		icon: () => "mdi:logout-variant",
		shortcuts: [{ key: "Escape" }],
		isEnabled: (e) => !!e.entered,
		isRelevant: (e) => !!e.entered,
		run: (e, t) => t.exitGroup()
	},
	{
		id: "deselect",
		group: "edit",
		label: () => i.commands.deselect,
		icon: () => "mdi:selection-off",
		shortcuts: [{ key: "Escape" }],
		isEnabled: vu,
		isRelevant: () => !1,
		run: (e, t) => t.deselect()
	},
	{
		id: "save",
		group: "view",
		label: () => i.commands.save,
		icon: () => "mdi:content-save-outline",
		shortcuts: [{
			key: "s",
			mod: !0
		}],
		anywhere: !0,
		isEnabled: (e) => !!e.dirty,
		run: (e, t) => t.save()
	},
	{
		id: "toggle-code",
		group: "view",
		label: () => i.commands.toggleCode,
		icon: () => "mdi:code-tags",
		shortcuts: [{
			key: "e",
			mod: !0
		}],
		anywhere: !0,
		isEnabled: () => !0,
		run: (e, t) => t.toggleCode()
	},
	{
		id: "zoom-in",
		group: "view",
		label: () => i.commands.zoomIn,
		icon: () => "mdi:magnify-plus-outline",
		shortcuts: [{
			key: "=",
			mod: !0
		}, {
			key: "+",
			mod: !0
		}],
		isEnabled: () => !0,
		run: (e, t) => t.zoom("in")
	},
	{
		id: "zoom-out",
		group: "view",
		label: () => i.commands.zoomOut,
		icon: () => "mdi:magnify-minus-outline",
		shortcuts: [{
			key: "-",
			mod: !0
		}],
		isEnabled: () => !0,
		run: (e, t) => t.zoom("out")
	},
	{
		id: "zoom-reset",
		group: "view",
		label: () => i.commands.zoomReset,
		icon: () => "mdi:magnify-scan",
		shortcuts: [{
			key: "0",
			mod: !0
		}],
		isEnabled: () => !0,
		run: (e, t) => t.zoom("reset")
	},
	{
		id: "show-shortcuts",
		group: "view",
		label: () => i.commands.showShortcuts,
		icon: () => "mdi:keyboard-outline",
		shortcuts: [{ key: "?" }],
		anywhere: !0,
		isEnabled: () => !0,
		run: (e, t) => t.showShortcuts()
	}
], Au = /* @__PURE__ */ new Set([
	"undo",
	"redo",
	"delete-item",
	"deselect",
	"save",
	"toggle-code",
	"zoom-in",
	"zoom-out",
	"zoom-reset",
	"show-shortcuts"
]), ju = ku.map((e) => Au.has(e.id) ? e : {
	...e,
	isEnabled: (t) => !t.basic && e.isEnabled(t)
}), Mu = (e) => ju.some((t) => t.id === e), Nu = (e) => {
	let t = ju.find((t) => t.id === e);
	if (!t) throw Error(`Unknown command ${e}`);
	return t;
}, Pu = (e, t) => {
	let n = t.ctrlKey || t.metaKey;
	return t.key.toLowerCase() === e.key.toLowerCase() && n === !!e.mod && (t.shiftKey === !!e.shift || Fu(e)) && !t.altKey;
}, Fu = (e) => e.key === "?" || e.key === "+", Iu = (e, t) => {
	let n = ju.filter((t) => t.shortcuts.some((t) => Pu(t, e)));
	return t ? n.find((e) => e.isEnabled(t)) : n[0];
}, Lu = {
	Delete: "Del",
	Backspace: "⌫",
	Escape: "Esc",
	ArrowLeft: "←",
	ArrowRight: "→",
	ArrowUp: "↑",
	ArrowDown: "↓"
}, Ru = (e, t) => {
	let n = Lu[e.key] ?? e.key.toUpperCase();
	return t ? `${e.mod ? "⌘" : ""}${e.shift ? "⇧" : ""}${n}` : [
		e.mod ? "Ctrl" : "",
		e.shift ? "Shift" : "",
		n
	].filter(Boolean).join("+");
}, zu = (e, t, n = !1) => {
	let r = e.label(t), [i] = e.shortcuts, a = i ? Ru(i, n) : "";
	return {
		label: r,
		icon: e.icon(t),
		title: a ? `${r} (${a})` : r,
		shortcut: a,
		enabled: e.isEnabled(t)
	};
}, Bu = [
	[
		"copy",
		"cut",
		"paste",
		"duplicate"
	],
	["delete-item"],
	["bring-to-front", "send-to-back"],
	[
		"group",
		"ungroup",
		"enter-group",
		"exit-group"
	]
], Vu = [
	[
		"copy",
		"cut",
		"paste"
	],
	["move-up", "move-down"],
	["toggle-hidden", "toggle-locked"],
	["delete-item"],
	["rename"],
	[
		"group",
		"ungroup",
		"enter-group",
		"exit-group"
	]
], Hu = [["paste", "paste-here"]], Uu = (e, t, n) => e.flatMap((e, r) => e.map((e) => Nu(e)).filter((e) => e.isRelevant?.(t) ?? !0).map((e, i) => {
	let a = zu(e, t, n);
	return {
		id: e.id,
		label: a.label,
		icon: a.icon,
		shortcut: a.shortcut,
		disabled: !a.enabled,
		danger: e.id === "delete-item",
		separatorBefore: i === 0 && r > 0
	};
})), Wu = [
	0,
	90,
	180,
	270
], Gu = (e, t) => Wu[(Wu.indexOf(e) + t + Wu.length) % Wu.length], Ku = (e) => Wu.some((t) => t === e), qu = (e) => e === 90 || e === 270, Ju = (e, t) => qu(t) ? {
	width: e.height,
	height: e.width
} : {
	width: e.width,
	height: e.height
}, Yu = (e, t, n) => qu(t) === qu(n) ? e : {
	width: e.height,
	height: e.width
}, Xu = (e, t) => {
	let n = Number(e);
	return Ku(n) ? n : t;
}, Zu = (e, t = "custom") => {
	let n = ko(t);
	return {
		id: "",
		schemaVersion: 1,
		name: "",
		mode: "advanced",
		status: "draft",
		language: e || "en",
		display: {
			profileId: n.id,
			width: n.width,
			height: n.height,
			palette: n.defaultPalette,
			background: "white",
			padding: 0,
			snapSize: 5,
			rotation: 0,
			deviceId: null,
			mediaAsDesigned: !1
		},
		items: [],
		createdAt: "",
		updatedAt: ""
	};
}, Qu = (e) => ({
	name: e.name,
	width: e.display.width,
	height: e.display.height,
	palette: e.display.palette,
	background: e.display.background,
	rotation: String(e.display.rotation),
	padding: e.display.padding,
	snapSize: e.display.snapSize,
	mediaAsDesigned: e.display.mediaAsDesigned
}), $u = (e, t) => {
	let n = structuredClone(e);
	return Object.assign(n.display, t), So[t.palette].includes(n.display.background) || (n.display.background = "white"), n;
}, ed = (e, t) => $u(e, {
	profileId: "custom",
	deviceId: t.id,
	...Ju(t, e.display.rotation),
	palette: t.palette
}), td = (e, t, n = t.defaultPalette) => $u(e, {
	profileId: t.id,
	deviceId: null,
	...Ju(t, e.display.rotation),
	palette: t.palettes.includes(n) ? n : t.defaultPalette
}), nd = (e, t) => {
	let n = {
		...Qu(e),
		...t
	}, r = structuredClone(e);
	r.name = String(n.name);
	let i = {
		width: Math.round(Number(n.width) || 0),
		height: Math.round(Number(n.height) || 0)
	}, a = i.width !== e.display.width || i.height !== e.display.height, o = Xu(n.rotation, e.display.rotation), s = a ? i : Yu(i, e.display.rotation, o);
	a && (r.display.profileId = "custom", r.display.deviceId = null), r.display.width = s.width, r.display.height = s.height, r.display.rotation = o, r.display.palette = n.palette in xo ? n.palette : "bw", r.display.padding = Math.round(Number(n.padding) || 0), r.display.snapSize = Math.round(Number(n.snapSize) || 0), r.display.mediaAsDesigned = n.mediaAsDesigned === !0;
	let c = So[r.display.palette];
	return r.display.background = c.includes(n.background) ? n.background : "white", r;
}, rd = (e) => {
	let { width: t, height: n, padding: r, snapSize: i } = e.display;
	return !!e.name.trim() && t >= 64 && t <= 4096 && n >= 64 && n <= 4096 && r >= 0 && r * 2 < Math.min(t, n) && i >= 1 && i <= 256;
}, id = (e, t, n, r) => {
	let i = t.trim().toLocaleLowerCase(r);
	return e.filter((e) => !i || e.name.toLocaleLowerCase(r).includes(i)).sort((e, t) => n === "name" ? e.name.localeCompare(t.name, r) : t.updatedAt.localeCompare(e.updatedAt) || e.name.localeCompare(t.name, r));
}, ad = 100, od = (e, t) => new Set(e.map(({ name: e }) => e.toLocaleLowerCase(t))), sd = (e, t) => `${Array.from(e).slice(0, ad - t.length).join("").trimEnd()}${t}`, cd = (e, t, n) => {
	let r = od(t, n), i = sd(e.name, " copy"), a = 2;
	for (; r.has(i.toLocaleLowerCase(n));) i = sd(e.name, ` copy ${a++}`);
	return i;
}, ld = (e, t, n) => od(t, n).has(e.name.toLocaleLowerCase(n)) ? cd(e, t, n) : e.name, ud = (e, t) => ({
	...structuredClone(e),
	id: "",
	name: t,
	status: "draft",
	createdAt: "",
	updatedAt: ""
}), dd = (e, t, n) => ({
	...Zu(n),
	...e,
	name: ld(e, t, n)
}), fd = Object.keys(xo).filter(Ao), pd = Oo.filter((e) => e.id !== "custom"), md = {
	size: !0,
	palettes: fd,
	backgrounds: []
}, hd = (e) => ({
	...md,
	backgrounds: So[e.display.palette]
}), gd = (e, t) => ({
	name: e,
	label: t,
	required: !0,
	selector: { number: {
		mode: "box",
		min: 64,
		max: 4096,
		unit_of_measurement: "px"
	} }
}), _d = () => [{
	name: "dimensions",
	type: "grid",
	flatten: !0,
	schema: [gd("width", i.fields.width), gd("height", i.fields.height)]
}], vd = (e) => [{
	name: "palette",
	label: i.fields.palette,
	required: !0,
	selector: { select: {
		mode: "dropdown",
		options: e.map((e) => ({
			value: e,
			label: xo[e]
		}))
	} }
}], yd = (e) => [{
	name: "background",
	label: i.fields.background,
	required: !0,
	selector: { select: {
		mode: "dropdown",
		options: e.map((e) => ({
			value: e,
			label: `${e[0].toUpperCase()}${e.slice(1)}`
		}))
	} }
}], bd = () => [{
	name: "rotation",
	label: i.fields.rotation,
	required: !0,
	selector: { select: {
		mode: "dropdown",
		options: Wu.map((e) => ({
			value: String(e),
			label: i.rotations[e]
		}))
	} }
}], xd = "mediaAsDesigned", Sd = () => [{
	name: xd,
	label: i.fields.mediaAsDesigned,
	selector: { boolean: {} }
}], Cd = (e) => (t) => "name" in t && t.name === "mediaAsDesigned" ? i.fields.mediaAsDesignedHelp(e) : "", wd = () => [{
	name: "advanced",
	type: "expandable",
	flatten: !0,
	title: i.fields.advanced,
	expanded: !1,
	schema: [{
		name: "padding",
		label: i.fields.padding,
		selector: { number: {
			mode: "box",
			min: 0,
			max: 1024,
			unit_of_measurement: "px"
		} }
	}, {
		name: "snapSize",
		label: i.fields.snapSize,
		selector: { number: {
			mode: "box",
			min: 1,
			max: 256,
			unit_of_measurement: "px"
		} }
	}]
}], Td = () => [{
	name: "name",
	label: i.fields.name,
	required: !0,
	selector: { text: {} }
}], Ed = (e = md) => [
	...Td(),
	...e.size ? _d() : [],
	...e.palettes.length > 1 ? vd(e.palettes) : [],
	...e.backgrounds.length > 0 ? yd(e.backgrounds) : [],
	...bd(),
	...Sd(),
	...wd()
], Dd = (e) => "label" in e ? e.label : e.title ?? "", Od = {
	bwr: "#d32f2f",
	bwry: "#d32f2f",
	bwy: "#d6a800",
	spectra6: "#246bfd",
	seven_color: "#ff8000"
}, kd = (e) => Od[e] ?? "#202124", Ad = (e, t, n) => {
	let r = new Date(e.updatedAt);
	return Number.isNaN(r.getTime()) ? "" : new Intl.DateTimeFormat(t, n).format(r);
}, jd = (e, t) => Ad(e, t, { dateStyle: "medium" }), Md = (e, t) => Ad(e, t, {
	dateStyle: "medium",
	timeStyle: "short"
}), Nd = (e, t) => Ad(e, t, {
	dateStyle: "medium",
	timeStyle: "medium"
}) || i.versions.noTime, Pd = (e) => e.target.value, Fd = (e) => e.composedPath().some((e) => e instanceof HTMLElement && (e.matches("input, textarea, select") || e.isContentEditable)), Id = [
	"button",
	"summary",
	"[role='button']",
	"[role='checkbox']",
	"[role='menuitem']",
	"[role='menuitemcheckbox']",
	"[role='menuitemradio']",
	"[role='option']",
	"[role='radio']",
	"[role='switch']",
	"[role='tab']"
].join(), Ld = (e, t) => {
	if (e.defaultPrevented || Fd(e)) return !0;
	let [n] = e.composedPath();
	return n instanceof HTMLElement && n.matches(Id) && !t;
}, Rd = () => /Mac|iPhone|iPad/.test(navigator.platform), zd = (e) => e.shiftKey || e.ctrlKey || e.metaKey, Bd = (e, t, n) => {
	let r = URL.createObjectURL(new Blob([t], { type: n })), i = document.createElement("a");
	i.href = r, i.download = e, i.click(), URL.revokeObjectURL(r);
}, Vd = (e) => new Promise((t) => {
	let n = document.createElement("input");
	n.type = "file", n.accept = e, n.addEventListener("change", () => t(n.files?.[0])), n.addEventListener("cancel", () => t(void 0)), n.click();
}), Hd = () => {
	let e = document.activeElement;
	for (; e?.shadowRoot?.activeElement;) e = e.shadowRoot.activeElement;
	return e instanceof HTMLElement ? e : void 0;
}, Ud = "1.2", Wd = 2e6, Gd = /^Missing closing ['"]quote/, Kd = /^[^'"]*[-:,[] *\{[{%]/, qd = /^\S(?:.*\S)?(?:\n+ *\S(?:.*\S)?)+\n?$/, Jd = /[\u007f-\u009f\u2028\u2029\ufeff\ufffe\uffff]/g, Yd = [
	/^(?:on|off|yes|no|=|<<)$/i,
	/^[-+]?\.?\d[\d_.:]*(?:e[-+]?\d+)?$/i,
	/^[-+]?0[bx][\da-f_]+$/i,
	/^\d{4}-\d/
], Xd = (e) => {
	let t = e.charCodeAt(0).toString(16);
	return t.length > 2 ? `\\u${t.padStart(4, "0")}` : `\\x${t.padStart(2, "0")}`;
}, Zd = (e) => qd.test(e) && e.search(Jd) < 0 ? N.BLOCK_LITERAL : /[\t\n\r]/.test(e) || e.search(Jd) >= 0 || Yd.some((t) => t.test(e)) ? N.QUOTE_DOUBLE : void 0, Qd = (e) => {
	let t = new aa(e, {
		aliasDuplicateObjects: !1,
		version: Ud
	});
	return qn(t, { Scalar: (e, t) => {
		typeof t.value == "string" && (t.type = Zd(t.value));
	} }), t.toString({
		doubleQuotedMinMultiLineLength: Infinity,
		lineWidth: 0
	}).replace(Jd, Xd);
}, $d = (e, t) => {
	let n = /* @__PURE__ */ new Map();
	for (let { key: r, value: a } of e.items) {
		let o = ef(r, t), s = A(r) ? r : e;
		if (typeof o != "string") return t(i.yamlFile.keyIsNotText, s);
		n.has(o) && t(i.yamlFile.repeatedKey, s), n.set(o, ef(a, t));
	}
	return Object.fromEntries(n);
}, ef = (e, t) => zn(e) ? t(i.yamlFile.reference, e) : M(e) && e.tag ? t(i.yamlFile.tag, e) : Vn(e) ? $d(e, t) : Hn(e) ? e.items.map((e) => ef(e, t)) : A(e) ? e.value : null, tf = (e) => {
	let t = 0, n = "";
	for (let r of new ao().lex(e)) {
		if (t += 1, t > Wd) throw Error(i.yamlFile.tooManyValues);
		/^['"]/.test(r) && (n = r);
	}
	return e.length - n.length;
}, nf = (e, t, n) => {
	switch (e) {
		case "MULTIPLE_DOCS": return i.yamlFile.severalDocuments;
		case "RESOURCE_EXHAUSTION": return i.app.fileTooDeep;
		default: return n ? i.yamlFile.templateWithoutQuotes(t) : i.yamlFile.invalid(t);
	}
}, rf = (e) => {
	let t = tf(e), n = new oo(), r = _o(e, {
		lineCounter: n,
		prettyErrors: !1,
		schema: "core",
		uniqueKeys: !1,
		version: Ud
	}), a = (e) => n.linePos(e).line, o = (t) => {
		let [r, i] = n.lineStarts.slice(t - 1, t + 1);
		return Kd.test(e.slice(r, i));
	}, [s] = r.errors;
	if (s) {
		let e = Gd.test(s.message), n = a(e ? t : s.pos[0]), r = !e && o(n);
		throw Error(nf(s.code, n, r));
	}
	if (r.directives.yaml.version !== Ud) throw Error(i.yamlFile.otherVersion);
	return ef(r.contents, (e, t) => {
		let n = a(t.range?.[0] ?? 0), r = e === i.yamlFile.keyIsNotText && o(n);
		throw Error(r ? i.yamlFile.templateWithoutQuotes(n) : e(n));
	});
}, af = (e) => typeof e == "string" && e !== "" ? e : void 0, U = (e, t) => e instanceof Error || typeof e == "object" && e && "message" in e ? af(e.message) ?? t : af(e) ?? t, of = (e) => {
	if (typeof e == "object" && e && "code" in e) return af(e.code);
}, sf = [".ttf", ".otf"], cf = sf.join(","), lf = 2097152, uf = (e) => sf.some((t) => e.toLowerCase().endsWith(t)), df = async (e) => {
	let t = new Uint8Array(await e.arrayBuffer()), n = 32768, r = "";
	for (let e = 0; e < t.length; e += n) r += String.fromCharCode(...t.subarray(e, e + n));
	return btoa(r);
}, ff = (e) => e < 1048576 ? `${Math.max(1, Math.round(e / 1024))} KB` : `${(e / 1048576).toFixed(1)} MB`, pf = "dashboard", mf = /\.ya?ml$/i, hf = [
	"application/yaml",
	"application/x-yaml",
	"text/yaml",
	"text/x-yaml"
], gf = [
	".json",
	"application/json",
	".yaml",
	".yml",
	...hf
].join(","), _f = 16777216, vf = 3670016, yf = 201, bf = /(?<!\\)(?:\\\\)*\\ud[89a-f]/, xf = (e, t) => `${e.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/ł/g, "l").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || pf}.${t}`, Sf = (e, t) => t === "yaml" ? {
	text: Qd(e),
	type: "application/yaml"
} : {
	text: JSON.stringify(e, null, 2),
	type: "application/json"
}, Cf = (e) => Object.fromEntries(e.map((e) => [e.source, e.suggestion])), wf = (e) => {
	try {
		return JSON.parse(e);
	} catch {
		return;
	}
}, Tf = (e) => {
	let t = [e];
	for (let e = 0; e < yf; e += 1) if (t = t.flatMap((e) => typeof e == "object" && e ? Object.values(e) : []), t.length === 0) return !1;
	return !0;
}, Ef = (e) => typeof e == "number" ? !Number.isFinite(e) : typeof e == "object" && !!e && Object.values(e).some(Ef), Df = ({ name: e = "", type: t }) => mf.test(e) || hf.includes(t), Of = (e) => {
	let t = wf(e);
	if (t === void 0) throw Error(i.app.notAJsonFile);
	return t;
}, kf = async (e) => {
	if (e.size > 16777216) throw Error(i.app.fileTooLarge(ff(_f)));
	let t = Df(e), n = await e.text(), r = t ? rf(n) : Of(n);
	if (Tf(r)) throw Error(i.app.fileTooDeep);
	if (Ef(r)) throw Error(i.app.numberNotFinite);
	let a = JSON.stringify(r);
	if (new TextEncoder().encode(a).length > 3670016) throw Error(i.app.contentTooLarge(ff(vf)));
	if (bf.test(a)) throw Error(t ? i.app.notAYamlFile : i.app.notAJsonFile);
	return r;
}, Af = (e) => {
	switch (of(e)) {
		case "file_is_basic": return i.app.fileIsBasic;
		case "file_is_advanced": return i.app.fileIsAdvanced;
		case "mode_unknown": return i.app.fileHasNoMode;
		case "grid_lost": return i.app.fileLostGrid;
		case "address_stays": return i.app.addressStays;
		case "too_many_addresses": return i.app.tooManyAddresses(100);
		case "entity_does_not_fit":
		case "too_many_choices": return i.app.entityDoesNotFit;
		case "entity_not_here": return i.app.entityNotHere;
		case "choice_not_in_file": return i.app.choiceNotInFile;
		default: return U(e, i.app.importFailed);
	}
}, jf = (e) => e.callWS({
	type: "opendisplay_studio/bootstrap",
	language: e.language
}), Mf = (e, t, n) => e.callWS({
	type: "opendisplay_studio/layout_frames",
	width: t.width,
	height: t.height,
	padding: t.padding,
	layout: n
}), Nf = (e) => e.callWS({
	type: "opendisplay_studio/reload_widgets",
	language: e.language
}), Pf = async (e, t) => (await e.callWS({
	type: "opendisplay_studio/create_dashboard",
	dashboard: t
})).dashboard, Ff = async (e, t) => (await e.callWS({
	type: "opendisplay_studio/update_dashboard",
	dashboard_id: t.id,
	dashboard: t
})).dashboard, If = (e, t) => e.callWS({
	type: "opendisplay_studio/get_dashboard",
	dashboard_id: t
}), Lf = async (e, t) => (await e.callWS({
	type: "opendisplay_studio/list_versions",
	dashboard_id: t
})).versions, Rf = async (e, t, n) => (await e.callWS({
	type: "opendisplay_studio/preview_version",
	dashboard_id: t,
	version: n
})).imageUrl, zf = async (e, t, n) => (await e.callWS({
	type: "opendisplay_studio/restore_version",
	dashboard_id: t.id,
	version: n,
	updated_at: t.updatedAt
})).dashboard, Bf = async (e, t) => {
	await e.callWS({
		type: "opendisplay_studio/delete_dashboard",
		dashboard_id: t
	});
}, Vf = (e, t) => e.callWS({
	type: "opendisplay_studio/compose_preview",
	dashboard: structuredClone(t)
}), Hf = async (e) => (await e.callWS({ type: "opendisplay_studio/list_devices" })).devices, Uf = async (e, t) => {
	await e.callWS({
		type: "opendisplay_studio/send_to_device",
		dashboard: structuredClone(t)
	});
}, Wf = async (e, t) => (await e.callWS({
	type: "opendisplay_studio/export_dashboard",
	dashboard: structuredClone(t)
})).file, Gf = async (e, t) => (await e.callWS({
	type: "opendisplay_studio/export_broken_dashboard",
	dashboard_id: t
})).record, Kf = (e, t, n, r) => e.callWS({
	type: "opendisplay_studio/prepare_import",
	file: t,
	mode: n.mode,
	display: n.display,
	...r && { choices: r }
}), qf = (e, t, n) => {
	let r = n && {
		leaveOut: n.leaveOut,
		entities: n.entities,
		slots: n.slots
	};
	return e.callWS({
		type: "opendisplay_studio/read_dashboard_file",
		file: t,
		...r && { choices: r }
	});
}, Jf, Yf = (e) => (Jf ??= e.callWS({ type: "opendisplay_studio/list_icons" }).then((e) => ({
	names: e.icons,
	glyphs: Object.fromEntries(Object.entries(e.glyphs).map(([e, t]) => [e, String.fromCodePoint(t)]))
})), Jf), Xf = async (e) => (await e.callWS({ type: "opendisplay_studio/list_fonts" })).fonts, Zf = async (e, t, n) => (await e.callWS({
	type: "opendisplay_studio/install_font",
	filename: t,
	data: n
})).fonts, Qf = async (e, t, n) => (await e.callWS({
	type: "opendisplay_studio/delete_font",
	name: t,
	force: n
})).fonts, $f, ep = (e) => ($f ??= Xf(e).catch((e) => {
	throw $f = void 0, e;
}), $f), tp = (e) => {
	$f = Promise.resolve(e);
}, np = (e) => [e.family, e.style].filter((e) => e !== "" && e !== "Regular").join(" "), rp = (e, t) => e.find((e) => e.name === t), W = (e, t, ...n) => {
	e.dispatchEvent(new CustomEvent(t, {
		detail: n[0],
		bubbles: !0,
		composed: !0
	}));
}, ip = 26, ap = (e) => {
	let t = String.fromCharCode(65 + e % ip);
	return e < ip ? t : ap(Math.floor(e / ip) - 1) + t;
}, op = "region-", sp = (e) => {
	let t = 1;
	for (; e.has(`${op}${t}`);) t += 1;
	let n = `${op}${t}`;
	return e.add(n), n;
}, cp = (e) => e.rowSpan > 1 || e.columnSpan > 1, lp = (e, t) => e.row - t.row || e.column - t.column, up = (e) => {
	let t = [];
	for (let n = e.row; n < e.row + e.rowSpan; n += 1) for (let r = e.column; r < e.column + e.columnSpan; r += 1) t.push({
		row: n,
		column: r
	});
	return t;
}, dp = (e, t) => e.regions.find((e) => up(e).some((e) => e.row === t.row && e.column === t.column)), fp = (e, t) => ({
	row: Math.min(e.row, t.row),
	column: Math.min(e.column, t.column),
	rowSpan: Math.abs(e.row - t.row) + 1,
	columnSpan: Math.abs(e.column - t.column) + 1
<<<<<<< HEAD
}), pp = (e) => {
	let t = [...e.regions], n = new Set(t.map((e) => e.id));
	for (let r = 0; r < e.rows; r += 1) for (let i = 0; i < e.columns; i += 1) dp({
=======
}), up = (e) => new Set(e.map((e) => e.id)), dp = (e, t = up(e.regions)) => {
	let n = [...e.regions];
	for (let r = 0; r < e.rows; r += 1) for (let i = 0; i < e.columns; i += 1) cp({
>>>>>>> origin/studio_v2
		...e,
		regions: n
	}, {
		row: r,
		column: i
<<<<<<< HEAD
	}) || t.push({
		id: sp(n),
=======
	}) || n.push({
		id: ip(t),
>>>>>>> origin/studio_v2
		row: r,
		column: i,
		rowSpan: 1,
		columnSpan: 1
	});
<<<<<<< HEAD
	return mp(t);
}, mp = (e) => [...e.filter(cp), ...e.filter((e) => !cp(e)).sort(lp)], hp = (e, t, n) => ({
	columns: e,
	rows: t,
	gap: n,
	regions: pp({
=======
	return fp(n);
}, fp = (e) => [...e.filter(ap), ...e.filter((e) => !ap(e)).sort(op)], pp = (e, t, n) => ({
	columns: e,
	rows: t,
	gap: n,
	regions: dp({
>>>>>>> origin/studio_v2
		columns: e,
		rows: t,
		gap: n,
		regions: []
	})
<<<<<<< HEAD
}), gp = (e, t) => e.row >= t.row && e.column >= t.column && e.row + e.rowSpan <= t.row + t.rowSpan && e.column + e.columnSpan <= t.column + t.columnSpan, _p = (e, t) => e.row < t.row + t.rowSpan && e.row + e.rowSpan > t.row && e.column < t.column + t.columnSpan && e.column + e.columnSpan > t.column, vp = (e, t) => e.regions.filter((e) => _p(e, t)).sort(lp), yp = (e, t) => {
	let n = vp(e, t);
	return n.length > 1 && n.every((e) => gp(e, t));
}, bp = (e, t, n) => {
	let r = vp(e, t), i = r.find((e) => n.has(e.id)) ?? r[0], a = r.filter((e) => e.id !== i.id), o = e.regions.filter((e) => !r.includes(e)).concat({
=======
}), mp = (e, t) => e.row >= t.row && e.column >= t.column && e.row + e.rowSpan <= t.row + t.rowSpan && e.column + e.columnSpan <= t.column + t.columnSpan, hp = (e, t) => e.row < t.row + t.rowSpan && e.row + e.rowSpan > t.row && e.column < t.column + t.columnSpan && e.column + e.columnSpan > t.column, gp = (e, t) => e.regions.filter((e) => hp(e, t)).sort(op), _p = (e, t) => {
	let n = {
		row: 0,
		column: 0,
		rowSpan: e.rows,
		columnSpan: e.columns
	}, r = gp(e, t);
	return mp(t, n) && r.length > 1 && r.every((e) => mp(e, t));
}, vp = (e, t, n) => {
	let r = gp(e, t), i = r.find((e) => n.has(e.id)) ?? r[0], a = e.regions.filter((e) => !r.includes(e)).concat({
>>>>>>> origin/studio_v2
		id: i.id,
		...t
	});
	return {
<<<<<<< HEAD
		layout: {
			...e,
			regions: mp(o)
		},
		removedRegionIds: a.map((e) => e.id)
	};
}, xp = (e, t) => {
=======
		...e,
		regions: fp(a)
	};
}, yp = (e, t) => {
>>>>>>> origin/studio_v2
	let n = e.regions.find((e) => e.id === t);
	if (!n) return e;
	let r = e.regions.filter((e) => e !== n), i = {
		id: n.id,
		row: n.row,
		column: n.column,
		rowSpan: 1,
		columnSpan: 1
<<<<<<< HEAD
	}, a = pp({
=======
	}, a = dp({
>>>>>>> origin/studio_v2
		...e,
		regions: [...r, i]
	});
	return {
		...e,
		regions: a
	};
<<<<<<< HEAD
}, Sp = (e, t, n) => {
=======
}, bp = (e, t, n) => {
>>>>>>> origin/studio_v2
	let r = {
		row: 0,
		column: 0,
		rowSpan: n,
		columnSpan: t
<<<<<<< HEAD
	}, i = e.regions.filter((e) => gp(e, r)), a = e.regions.filter((e) => !i.includes(e)), o = {
=======
	}, i = e.regions.filter((e) => mp(e, r)), a = {
>>>>>>> origin/studio_v2
		...e,
		columns: t,
		rows: n,
		regions: i
	};
	return {
<<<<<<< HEAD
		layout: {
			...o,
			regions: pp(o)
		},
		removedRegionIds: a.map((e) => e.id)
	};
}, Cp = (e, t) => {
	let n = Math.max(e.start * t.lines, t.start * e.lines), r = Math.min((e.start + e.span) * t.lines, (t.start + t.span) * e.lines);
	return Math.max(0, r - n);
}, wp = (e, t, n, r) => Cp({
	start: t.column,
	span: t.columnSpan,
	lines: e.columns
}, {
	start: r.column,
	span: r.columnSpan,
	lines: n.columns
}) * Cp({
	start: t.row,
	span: t.rowSpan,
	lines: e.rows
}, {
	start: r.row,
	span: r.rowSpan,
	lines: n.rows
}), Tp = (e, t, n) => {
	let r = (r) => wp(e, t, n, r);
	return n.regions.reduce((e, t) => r(t) > r(e) ? t : e);
}, Ep = (e, t, n) => {
	let r = new Set(e.regions.map((e) => e.id)), i = e.regions.toSorted(lp), a = /* @__PURE__ */ new Set(), o = t.regions.map((o) => {
		let s = i.filter((n) => Tp(e, n, t) === o), c = s.find((e) => n.has(e.id)) ?? s[0];
		return c && a.add(c.id), {
			id: c?.id ?? sp(r),
			...o
		};
	});
	return {
		layout: {
			columns: t.columns,
			rows: t.rows,
			gap: e.gap,
			regions: mp(o)
		},
		removedRegionIds: e.regions.map((e) => e.id).filter((e) => !a.has(e))
	};
}, Dp = (e, t) => e.regions.find((e) => t.x >= e.x && t.x < e.x + e.width && t.y >= e.y && t.y < e.y + e.height)?.id, Op = (e, t, n, r) => {
	let i = structuredClone(e);
	return i.mode = t, t === "basic" ? i.layout ??= r ?? hp(2, 2, n) : delete i.layout, i;
}, kp = (e) => e.items.filter((e) => e.kind === "widget"), Ap = (e, t) => kp(e).find((e) => e.region === t), jp = (e) => new Set(kp(e).flatMap((e) => e.region ?? [])), Mp = (e, t, n) => {
	let r = jp(e), i = t.regions.filter((e) => !r.has(e.id));
	return i.find((e) => e.id === n) ?? i[0];
}, Np = (e, t, n, r) => {
	let i = Xl(t, 0, 0, e);
	return i.region = n.id, i.frame = { ...r }, e.items.push(i), i;
}, Pp = (e, t) => e.filter((e) => e.kind !== "widget" || !t.includes(e.region ?? "")), Fp = (e, t) => {
	e.layout = t.layout, e.items = Pp(e.items, t.removedRegionIds);
}, Ip = (e, t) => {
	if (!e.layout) return;
	let n = jp(e);
	Fp(e, bp(e.layout, t, n));
}, Lp = (e, t) => {
	e.layout &&= xp(e.layout, t);
}, Rp = (e, t) => {
	e.layout && Fp(e, Sp(e.layout, t.columns, t.rows));
}, zp = (e, t) => {
	if (!e.layout) return;
	let n = jp(e);
	Fp(e, Ep(e.layout, t, n));
}, Bp = (e, t) => {
=======
		...a,
		regions: dp(a, up(e.regions))
	};
}, xp = (e, { columns: t, rows: n, regions: r }) => {
	let i = up(e.regions), a = r.map((e) => ({
		id: ip(i),
		...e
	}));
	return {
		columns: t,
		rows: n,
		gap: e.gap,
		regions: fp(a)
	};
}, Sp = (e, t) => e.regions.find((e) => t.x >= e.x && t.x < e.x + e.width && t.y >= e.y && t.y < e.y + e.height)?.id, Cp = (e, t, n, r) => {
	let i = structuredClone(e);
	return i.mode = t, t === "basic" ? i.layout ??= r ?? pp(2, 2, n) : delete i.layout, i;
}, wp = (e) => e.items.filter((e) => e.kind === "widget"), Tp = (e, t) => wp(e).find((e) => e.region === t), Ep = (e) => new Set(wp(e).flatMap((e) => e.region ?? [])), Dp = (e, t, n) => {
	let r = Ep(e), i = t.regions.filter((e) => !r.has(e.id));
	return i.find((e) => e.id === n) ?? i[0];
}, Op = (e, t, n, r) => {
	let i = Xl(t, 0, 0, e);
	return i.region = n.id, r && (i.frame = { ...r }), e.items.push(i), i;
}, kp = (e, t) => t.regions.toSorted(op).flatMap((t) => Tp(e, t.id) ?? []), Ap = (e, t, n) => {
	let r = new Set(n.regions.map((e) => e.id)), i = Ep(e), a = n.regions.filter((e) => !i.has(e.id)).sort(op), o = kp(e, t).filter((e) => !r.has(e.region ?? "")), s = o.slice(a.length);
	return o.slice(0, a.length).forEach((e, t) => {
		e.region = a[t].id;
	}), e.items = e.items.filter((e) => e.kind !== "widget" || !s.includes(e)), e.layout = n, s;
}, jp = (e, t) => {
	let { layout: n } = e;
	return n ? Ap(e, n, vp(n, t, Ep(e))) : [];
}, Mp = (e, t) => {
	let { layout: n } = e;
	n && Ap(e, n, yp(n, t));
}, Np = (e, t) => {
	let { layout: n } = e;
	return n ? Ap(e, n, bp(n, t.columns, t.rows)) : [];
}, Pp = (e, t) => {
	let { layout: n } = e;
	return n ? Ap(e, n, xp(n, t)) : [];
}, Fp = (e, t) => {
>>>>>>> origin/studio_v2
	e.layout &&= {
		...e.layout,
		gap: t
	};
<<<<<<< HEAD
}, Vp = [
=======
}, Ip = [
>>>>>>> origin/studio_v2
	{
		id: "one-region",
		columns: 1,
		rows: 1,
		regions: [{
			row: 0,
			column: 0,
			rowSpan: 1,
			columnSpan: 1
		}]
	},
	{
		id: "two-columns",
		columns: 2,
		rows: 1,
		regions: [{
			row: 0,
			column: 0,
			rowSpan: 1,
			columnSpan: 1
		}, {
			row: 0,
			column: 1,
			rowSpan: 1,
			columnSpan: 1
		}]
	},
	{
		id: "two-rows",
		columns: 1,
		rows: 2,
		regions: [{
			row: 0,
			column: 0,
			rowSpan: 1,
			columnSpan: 1
		}, {
			row: 1,
			column: 0,
			rowSpan: 1,
			columnSpan: 1
		}]
	},
	{
		id: "three-columns",
		columns: 3,
		rows: 1,
		regions: [
			{
				row: 0,
				column: 0,
				rowSpan: 1,
				columnSpan: 1
			},
			{
				row: 0,
				column: 1,
				rowSpan: 1,
				columnSpan: 1
			},
			{
				row: 0,
				column: 2,
				rowSpan: 1,
				columnSpan: 1
			}
		]
	},
	{
		id: "three-rows",
		columns: 1,
		rows: 3,
		regions: [
			{
				row: 0,
				column: 0,
				rowSpan: 1,
				columnSpan: 1
			},
			{
				row: 1,
				column: 0,
				rowSpan: 1,
				columnSpan: 1
			},
			{
				row: 2,
				column: 0,
				rowSpan: 1,
				columnSpan: 1
			}
		]
	},
	{
		id: "two-by-two",
		columns: 2,
		rows: 2,
		regions: [
			{
				row: 0,
				column: 0,
				rowSpan: 1,
				columnSpan: 1
			},
			{
				row: 0,
				column: 1,
				rowSpan: 1,
				columnSpan: 1
			},
			{
				row: 1,
				column: 0,
				rowSpan: 1,
				columnSpan: 1
			},
			{
				row: 1,
				column: 1,
				rowSpan: 1,
				columnSpan: 1
			}
		]
	},
	{
		id: "large-top",
		columns: 2,
		rows: 3,
		regions: [
			{
				row: 0,
				column: 0,
				rowSpan: 2,
				columnSpan: 2
			},
			{
				row: 2,
				column: 0,
				rowSpan: 1,
				columnSpan: 1
			},
			{
				row: 2,
				column: 1,
				rowSpan: 1,
				columnSpan: 1
			}
		]
	},
	{
		id: "large-bottom",
		columns: 2,
		rows: 3,
		regions: [
			{
				row: 1,
				column: 0,
				rowSpan: 2,
				columnSpan: 2
			},
			{
				row: 0,
				column: 0,
				rowSpan: 1,
				columnSpan: 1
			},
			{
				row: 0,
				column: 1,
				rowSpan: 1,
				columnSpan: 1
			}
		]
	},
	{
		id: "large-left",
		columns: 3,
		rows: 2,
		regions: [
			{
				row: 0,
				column: 0,
				rowSpan: 2,
				columnSpan: 2
			},
			{
				row: 0,
				column: 2,
				rowSpan: 1,
				columnSpan: 1
			},
			{
				row: 1,
				column: 2,
				rowSpan: 1,
				columnSpan: 1
			}
		]
	},
	{
		id: "large-right",
		columns: 3,
		rows: 2,
		regions: [
			{
				row: 0,
				column: 1,
				rowSpan: 2,
				columnSpan: 2
			},
			{
				row: 0,
				column: 0,
				rowSpan: 1,
				columnSpan: 1
			},
			{
				row: 1,
				column: 0,
				rowSpan: 1,
				columnSpan: 1
			}
		]
	}
<<<<<<< HEAD
], Hp = "two-by-two", Up = "one-region", Wp = {
	width: 72,
	height: 64
}, Gp = 8, Kp = 4, qp = (e) => i.basic.readyMade[e], Jp = (e) => e.map(({ row: e, column: t, rowSpan: n, columnSpan: r }) => [
=======
], Lp = "two-by-two", Rp = "one-region", zp = {
	width: 72,
	height: 64
}, Bp = 8, Vp = 4, Hp = (e) => i.basic.readyMade[e], Up = (e) => e.map(({ row: e, column: t, rowSpan: n, columnSpan: r }) => [
>>>>>>> origin/studio_v2
	e,
	t,
	n,
	r
<<<<<<< HEAD
].join()).sort().join(";"), Yp = (e) => Vp.find((t) => t.columns === e.columns && t.rows === e.rows && Jp(t.regions) === Jp(e.regions)), Xp = (e, t, n, r) => (e + n) / t * r - n, Zp = (e, { width: t, height: n, padding: r }, i) => e.regions.every((a) => {
	let o = Xp(t - 2 * r, e.columns, i, a.columnSpan), s = Xp(n - 2 * r, e.rows, i, a.rowSpan);
	return o >= Wp.width && s >= Wp.height && o <= Gp * s && s <= Kp * o;
}), Qp = (e, t, n) => {
	let r = n && Yp(n)?.id;
	return Vp.filter((n) => n.id === Up || n.id === r || Zp(n, e, t));
}, $p = (e) => {
	let { layout: t, display: n } = e;
	if (!t) return e;
	let r = Qp(n, t.gap), i = Yp(t);
	if (!i || r.includes(i)) return e;
	let a = r.find(({ id: e }) => e === Hp) ?? r[0], o = structuredClone(e);
	return zp(o, a), o;
}, em = class {
=======
].join()).sort().join(";"), Wp = (e) => Ip.find((t) => t.columns === e.columns && t.rows === e.rows && Up(t.regions) === Up(e.regions)), Gp = (e, t, n, r) => (e + n) / t * r - n, Kp = (e, { width: t, height: n, padding: r }, i) => e.regions.every((a) => {
	let o = Gp(t - 2 * r, e.columns, i, a.columnSpan), s = Gp(n - 2 * r, e.rows, i, a.rowSpan);
	return o >= zp.width && s >= zp.height && o <= Bp * s && s <= Vp * o;
}), qp = (e, t, n) => {
	let r = n && Wp(n)?.id;
	return Ip.filter((n) => n.id === Rp || n.id === r || Kp(n, e, t));
}, Jp = (e) => {
	let { layout: t, display: n } = e;
	if (!t) return e;
	let r = qp(n, t.gap), i = Wp(t);
	if (!i || r.includes(i)) return e;
	let a = r.find(({ id: e }) => e === Lp) ?? r[0], o = structuredClone(e);
	return Pp(o, a), o;
}, Yp = class {
>>>>>>> origin/studio_v2
	constructor(e) {
		this.fromPointer = !1, this.lastInput = "key", this.onPointerDown = () => {
			this.fromPointer = !0, this.lastInput = "pointer";
		}, this.onKeyDown = () => {
			let e = Hd();
			this.lastInput === "key" && e !== this.focusBeforeKey && (this.fromPointer = !1), this.lastInput = "key", this.focusBeforeKey = e;
		}, e.addController(this);
	}
	hostConnected() {
		window.addEventListener("pointerdown", this.onPointerDown, !0), window.addEventListener("keydown", this.onKeyDown, !0);
	}
	hostDisconnected() {
		window.removeEventListener("pointerdown", this.onPointerDown, !0), window.removeEventListener("keydown", this.onKeyDown, !0);
	}
	get isPointer() {
		return this.fromPointer;
	}
<<<<<<< HEAD
}, tm = 100, nm = class {
=======
}, Xp = 100, Zp = class {
>>>>>>> origin/studio_v2
	constructor() {
		this.undoStack = [], this.redoStack = [];
	}
	get undoCount() {
		return this.undoStack.length;
	}
	get redoCount() {
		return this.redoStack.length;
	}
	record(e) {
<<<<<<< HEAD
		this.undoStack.push(structuredClone(e)), this.undoStack.length > tm && this.undoStack.shift(), this.redoStack = [];
=======
		this.undoStack.push(structuredClone(e)), this.undoStack.length > Xp && this.undoStack.shift(), this.redoStack = [];
>>>>>>> origin/studio_v2
	}
	undo(e) {
		let t = this.undoStack.pop();
		if (t !== void 0) return this.redoStack.push(structuredClone(e)), t;
	}
	redo(e) {
		let t = this.redoStack.pop();
		if (t !== void 0) return this.undoStack.push(structuredClone(e)), t;
	}
	update(e) {
		this.undoStack = this.undoStack.map(e), this.redoStack = this.redoStack.map(e);
	}
	clear() {
		this.undoStack = [], this.redoStack = [];
	}
<<<<<<< HEAD
}, rm = (e, t) => {
=======
}, Qp = (e, t) => {
>>>>>>> origin/studio_v2
	let n = E(e.items, t);
	if (!n) return;
	let { parent: r } = n;
	return r ? {
		x: 0,
		y: 0,
		width: r.width,
		height: r.height
	} : mt(e);
<<<<<<< HEAD
}, im = (e, t, n, r) => {
	let i = E(e.items, t), a = rm(e, t);
	if (!i || !a || i.item.locked) return;
	let o = C(i.item, r), s = le(n, "lt"), c = a.x + (a.width - o.width) * s.x, l = a.y + (a.height - o.height) * s.y;
	w(i.item, Math.round(c - o.x), Math.round(l - o.y));
}, am = (e) => e.entities.length > 0 || e.slots.length > 0, om = (e) => am(e) || e.templates.length > 0 || e.unclearWidgets.length > 0 || e.tooMany, sm = ({ offers: e }, t) => {
	if (t.length === 0) return;
	let [n, ...r] = t.map((t) => new Set(e[t]));
	return [...n].filter((e) => r.every((t) => t.has(e)));
}, cm = (e) => [...new Set(e.map(({ name: e }) => e))], lm = (e, t) => {
=======
}, $p = (e, t, n, r) => {
	let i = E(e.items, t), a = Qp(e, t);
	if (!i || !a || i.item.locked) return;
	let o = C(i.item, r), s = le(n, "lt"), c = a.x + (a.width - o.width) * s.x, l = a.y + (a.height - o.height) * s.y;
	w(i.item, Math.round(c - o.x), Math.round(l - o.y));
}, em = (e) => e.entities.length > 0 || e.slots.length > 0, tm = (e) => em(e) || e.templates.length > 0 || e.unclearWidgets.length > 0 || e.tooMany, nm = ({ offers: e }, t) => {
	if (t.length === 0) return;
	let [n, ...r] = t.map((t) => new Set(e[t]));
	return [...n].filter((e) => r.every((t) => t.has(e)));
}, rm = (e) => [...new Set(e.map(({ name: e }) => e))], im = (e, t) => {
>>>>>>> origin/studio_v2
	if (t.size === 0) return e;
	let n = (e) => e.map((e) => ({
		...e,
		usedBy: e.usedBy.filter(({ leftOutWith: e }) => !e.some((e) => t.has(e)))
	})).filter(({ usedBy: e }) => e.length > 0);
	return {
		...e,
		entities: n(e.entities),
		templates: n(e.templates)
	};
<<<<<<< HEAD
}, um = (e) => {
=======
}, am = (e) => {
>>>>>>> origin/studio_v2
	let t = i.importDialog, n = [];
	return e.gridLost && n.push({
		...t.gridLost,
		names: []
	}), e.missingWidgets.length > 0 && n.push({
		...t.missingWidgets,
		names: e.missingWidgets
	}), e.missingFonts.length > 0 && n.push({
		...t.missingFonts,
		names: e.missingFonts
	}), n;
<<<<<<< HEAD
}, dm = (e) => um(e).length > 0 || e.webAddresses.length > 0, fm = /* @__PURE__ */ new Set([
	"dashboard_changed",
	"not_found",
	"version_not_found"
]), pm = async (e, t, n) => {
	if (fm.has(of(n) ?? "")) try {
=======
}, om = (e) => am(e).length > 0 || e.webAddresses.length > 0, sm = /* @__PURE__ */ new Set(["dashboard_changed", "not_found"]), cm = async (e, t, n) => {
	if (sm.has(of(n) ?? "")) try {
>>>>>>> origin/studio_v2
		let n = await If(e, t);
		return "dashboard" in n ? {
			kind: "newer",
			dashboard: n.dashboard
		} : {
			kind: "broken",
			dashboard: n.brokenDashboard
		};
	} catch (e) {
		if (of(e) === "not_found") return { kind: "deleted" };
		throw e;
	}
<<<<<<< HEAD
}, mm = (e, t) => e.some(({ id: e }) => e === t.id) ? e.map((e) => e.id === t.id ? t : e) : [...e, t], hm = (e, t) => e.filter(({ id: e }) => e !== t), gm = ({ dashboards: e, brokenDashboards: t }, n) => ({
	dashboards: mm(e, n),
	brokenDashboards: hm(t, n.id)
}), _m = (e, t, n) => {
	if (n.kind === "newer") return gm(e, n.dashboard);
	let { dashboards: r, brokenDashboards: i } = e;
	return {
		dashboards: hm(r, t),
		brokenDashboards: n.kind === "broken" ? mm(i, n.dashboard) : hm(i, t)
	};
}, vm = (e, { id: t, createdAt: n, updatedAt: r }) => ({
=======
}, lm = (e, t) => e.some(({ id: e }) => e === t.id) ? e.map((e) => e.id === t.id ? t : e) : [...e, t], um = (e, t) => e.filter(({ id: e }) => e !== t), dm = ({ dashboards: e, brokenDashboards: t }, n) => ({
	dashboards: lm(e, n),
	brokenDashboards: um(t, n.id)
}), fm = (e, t, n) => {
	if (n.kind === "newer") return dm(e, n.dashboard);
	let { dashboards: r, brokenDashboards: i } = e;
	return {
		dashboards: um(r, t),
		brokenDashboards: n.kind === "broken" ? lm(i, n.dashboard) : um(i, t)
	};
}, pm = (e, { id: t, createdAt: n, updatedAt: r }) => ({
>>>>>>> origin/studio_v2
	...e,
	id: t,
	createdAt: n,
	updatedAt: r
<<<<<<< HEAD
}), ym = (e, t, n) => {
	let r = new Map(Object.entries(t.display)), i = Object.entries(n.display).filter(([e, t]) => r.get(e) !== t);
	return {
		...vm(e, n),
=======
}), mm = (e, t, n) => {
	let r = new Map(Object.entries(t.display)), i = Object.entries(n.display).filter(([e, t]) => r.get(e) !== t);
	return {
		...pm(e, n),
>>>>>>> origin/studio_v2
		name: n.name === t.name ? e.name : n.name,
		display: {
			...e.display,
			...Object.fromEntries(i)
		}
	};
<<<<<<< HEAD
}, bm = (e, t, n) => e.updatedAt === t.updatedAt ? vm(ym(n, t, e), n) : e, G = F`
=======
}, hm = (e, t, n) => e.updatedAt === t.updatedAt ? pm(mm(n, t, e), n) : e, W = F`
>>>>>>> origin/studio_v2
  * {
    box-sizing: border-box;
  }
  button,
  input,
  select {
    font: inherit;
    color: inherit;
  }
  button {
    cursor: pointer;
  }
  ha-icon {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 18px;
    height: 18px;
    color: currentColor;
    line-height: 1;
  }
`, K = F`
  .status {
    padding: 5px 10px;
    border-radius: 999px;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  .status.ready {
    color: #197438;
    background: #dff5e6;
  }
  .status.draft {
    color: #635b00;
    background: #f7efc3;
  }
  .status.broken {
    color: var(--studio-text);
    background: color-mix(
      in srgb,
      var(--error-color, #db4437) 22%,
      transparent
    );
  }
  .eyebrow {
    display: block;
    color: var(--studio-muted);
    font: 700 9px/1.2 var(--code-font-family, monospace);
    letter-spacing: 0.14em;
    text-transform: uppercase;
  }
  .icon-button {
    border: 0;
    border-radius: 7px;
    width: 34px;
    height: 34px;
    display: inline-grid;
    place-items: center;
    background: transparent;
    color: var(--studio-muted);
  }
  .icon-button:hover {
    background: var(--studio-accent-soft);
    color: var(--studio-accent);
  }
  .count {
    min-width: 22px;
    padding: 2px 6px;
    border-radius: 999px;
    text-align: center;
    background: var(--secondary-background-color, #eef1f2);
  }
  ha-dialog {
    --dialog-content-padding: 0;
  }
<<<<<<< HEAD
`, xm = F`
=======
`, gm = F`
>>>>>>> origin/studio_v2
  .dashboard-card,
  .dashboard-add-card {
    min-width: 0;
    padding: 0;
    border: 1px solid var(--studio-border);
    border-radius: 13px;
    text-align: start;
    background: var(--studio-surface);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
  }
  /* A card is as tall as its picture and its two lines; the add card matches it. */
  .dashboard-add-card {
    min-height: 200px;
  }
  .dashboard-card:hover,
  .dashboard-card:focus-within,
  .dashboard-add-card:hover,
  .dashboard-add-card:focus-visible {
    border-color: color-mix(
      in srgb,
      var(--studio-accent) 55%,
      var(--studio-border)
    );
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.09);
    outline: 0;
    transform: translateY(-1px);
  }
<<<<<<< HEAD
`, Sm = F`
=======
`, _m = F`
>>>>>>> origin/studio_v2
  .dashboard-card {
    position: relative;
    display: grid;
    grid-template-rows: 150px auto;
  }
  .dashboard-card-open {
    position: absolute;
    inset: 0;
    z-index: 1;
    padding: 0;
    border: 0;
    border-radius: inherit;
    background: transparent;
  }
  .dashboard-card-open:focus-visible {
    outline: 2px solid var(--studio-accent);
    outline-offset: 2px;
  }
  .dashboard-card-preview {
    position: relative;
    display: grid;
    place-items: center;
    overflow: hidden;
    padding: 35px 23px 23px;
    border-radius: 12px 12px 0 0;
    background: color-mix(
      in srgb,
      var(--primary-background-color, #f5f7f8) 70%,
      var(--studio-surface)
    );
    pointer-events: none;
  }
  .dashboard-card-copy {
    min-width: 0;
    display: grid;
    align-content: start;
    gap: 7px;
    padding: 13px 15px 15px;
    border-radius: 0 0 12px 12px;
    pointer-events: none;
  }
  .dashboard-card-title {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }
  .dashboard-card-title strong {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 14px;
  }
  .dashboard-card-title .status {
    flex: none;
    padding: 3px 7px;
    font-size: 8px;
  }
  .dashboard-card-copy small {
    color: var(--studio-muted);
    font-size: 10px;
  }
<<<<<<< HEAD
`, Cm = F`
=======
`, vm = F`
>>>>>>> origin/studio_v2
  .box {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    height: 28px;
    padding: 0 8px;
    border: 1px solid var(--studio-border);
    border-radius: 7px;
    background: var(--secondary-background-color, #f3f5f6);
    color: var(--studio-text);
  }
  .box:hover {
    border-color: color-mix(
      in srgb,
      var(--studio-text) 25%,
      var(--studio-border)
    );
  }
  .box:focus-within {
    border-color: var(--primary-color);
  }
  .box.disabled {
    opacity: 0.55;
  }
  .box .inner-label,
  .box .unit {
    flex: none;
    color: var(--studio-muted);
    font-size: 10px;
  }
  .box input,
  .box select {
    flex: 1;
    min-width: 0;
    height: 100%;
    padding: 0;
    border: 0;
    outline: 0;
    background: transparent;
    font-size: 12px;
  }
  .box input.mono {
    font-family: var(--code-font-family, monospace);
  }
  .field-label {
    display: block;
    margin-bottom: 4px;
    color: var(--studio-muted);
    font-size: 11px;
    font-weight: 500;
  }
  textarea.compact {
    display: block;
    width: 100%;
    min-height: 56px;
    padding: 8px;
    border: 1px solid var(--studio-border);
    border-radius: 7px;
    background: var(--secondary-background-color, #f3f5f6);
    color: var(--studio-text);
    font-size: 12px;
    resize: vertical;
  }
  textarea.compact.mono {
    font-family: var(--code-font-family, monospace);
  }
  textarea.compact:focus {
    border-color: var(--primary-color);
    outline: 0;
  }
  .segmented {
    display: flex;
    height: 28px;
    padding: 2px;
    border: 1px solid var(--studio-border);
    border-radius: 7px;
    background: var(--secondary-background-color, #f3f5f6);
  }
  .segmented button {
    flex: 1;
    min-width: 0;
    border: 0;
    border-radius: 5px;
    background: transparent;
    color: var(--studio-muted);
    font-size: 11px;
    font-weight: 500;
  }
  .segmented button[aria-pressed="true"] {
    background: var(--primary-color);
    color: var(--text-primary-color, #fff);
  }
<<<<<<< HEAD
`, wm = Ol(class extends kl {
=======
`, ym = Ol(class extends kl {
>>>>>>> origin/studio_v2
	constructor(e) {
		if (super(e), e.type !== Dl.ATTRIBUTE || e.name !== "class" || e.strings?.length > 2) throw Error("`classMap()` can only be used in the `class` attribute and must be the only part in the attribute.");
	}
	render(e) {
		return " " + Object.keys(e).filter((t) => e[t]).join(" ") + " ";
	}
	update(e, [t]) {
		if (this.st === void 0) {
			this.st = /* @__PURE__ */ new Set(), e.strings !== void 0 && (this.nt = new Set(e.strings.join(" ").split(/\s/).filter((e) => e !== "")));
			for (let e in t) t[e] && !this.nt?.has(e) && this.st.add(e);
			return this.render(t);
		}
		let n = e.element.classList;
		for (let e of this.st) e in t || (n.remove(e), this.st.delete(e));
		for (let e in t) {
			let r = !!t[e];
			r === this.st.has(e) || this.nt?.has(e) || (r ? (n.add(e), this.st.add(e)) : (n.remove(e), this.st.delete(e)));
		}
		return il;
	}
<<<<<<< HEAD
}), Tm = 2, q = (e, t) => t === "x" ? e.x : e.y, Em = (e, t) => t === "x" ? e.width : e.height, Dm = (e, t) => {
	let n = q(e, t), r = Em(e, t);
=======
}), bm = 2, K = (e, t) => t === "x" ? e.x : e.y, xm = (e, t) => t === "x" ? e.width : e.height, Sm = (e, t) => {
	let n = K(e, t), r = xm(e, t);
>>>>>>> origin/studio_v2
	return [
		n,
		n + r / 2,
		n + r
	];
<<<<<<< HEAD
}, Om = (e, t, n) => {
	let r = [], i = (t, i, a) => {
		for (let o of Dm(t, n)) Dm(e, n).forEach((e, t) => {
=======
}, Cm = (e, t, n) => {
	let r = [], i = (t, i, a) => {
		for (let o of Sm(t, n)) Sm(e, n).forEach((e, t) => {
>>>>>>> origin/studio_v2
			let n = Math.abs(o - e);
			n <= i && r.push({
				offset: Math.round(o - e),
				distance: n,
				source: a,
				own: t,
				line: o
			});
		});
	};
<<<<<<< HEAD
	return t.siblings.forEach((e) => i(e, 5, "sibling")), i(t.parent, 8, "parent"), r.push(...Am(e, t.siblings, n)), r.sort(Mm)[0];
}, km = (e, t, n) => q(e, n) < q(t, n) + Em(t, n) && q(t, n) < q(e, n) + Em(e, n), Am = (e, t, n) => {
	let r = n === "x" ? "y" : "x", i = t.filter((t) => km(t, e, r)), a = [];
	for (let t of i) for (let r of i) {
		let i = q(r, n) - (q(t, n) + Em(t, n)) - Em(e, n);
		if (i < 0) continue;
		let o = q(t, n) + Em(t, n) + i / 2, s = Math.abs(o - q(e, n));
=======
	return t.siblings.forEach((e) => i(e, 5, "sibling")), i(t.parent, 8, "parent"), r.push(...Tm(e, t.siblings, n)), r.sort(Dm)[0];
}, wm = (e, t, n) => K(e, n) < K(t, n) + xm(t, n) && K(t, n) < K(e, n) + xm(e, n), Tm = (e, t, n) => {
	let r = n === "x" ? "y" : "x", i = t.filter((t) => wm(t, e, r)), a = [];
	for (let t of i) for (let r of i) {
		let i = K(r, n) - (K(t, n) + xm(t, n)) - xm(e, n);
		if (i < 0) continue;
		let o = K(t, n) + xm(t, n) + i / 2, s = Math.abs(o - K(e, n));
>>>>>>> origin/studio_v2
		s <= 8 && a.push({
			offset: Math.round(o - q(e, n)),
			distance: s,
			source: "spacing"
		});
	}
	return a;
<<<<<<< HEAD
}, jm = (e) => e.distance - (e.source === "parent" ? Tm : 0), Mm = (e, t) => jm(e) - jm(t) || Number(t.source === "parent") - Number(e.source === "parent"), Nm = (e, t, n) => ({
	dx: Pm(e, t, "x", n),
	dy: Pm(e, t, "y", n)
}), Pm = (e, t, n, r) => {
	let i = Om(e, t, n), a = r?.[n];
	if (a) {
		let t = Dm(e, n)[a.own], r = Math.abs(a.line - t);
=======
}, Em = (e) => e.distance - (e.source === "parent" ? bm : 0), Dm = (e, t) => Em(e) - Em(t) || Number(t.source === "parent") - Number(e.source === "parent"), Om = (e, t, n) => ({
	dx: km(e, t, "x", n),
	dy: km(e, t, "y", n)
}), km = (e, t, n, r) => {
	let i = Cm(e, t, n), a = r?.[n];
	if (a) {
		let t = Sm(e, n)[a.own], r = Math.abs(a.line - t);
>>>>>>> origin/studio_v2
		if (r <= 12 && (!i || i.distance >= r)) return Math.round(a.line - t);
	}
	return r && (i?.source === "parent" && i.own !== void 0 && i.line !== void 0 ? r[n] = {
		own: i.own,
		line: i.line
	} : delete r[n]), i?.offset ?? 0;
<<<<<<< HEAD
}, Fm = (e, t, n) => {
	let r = [], i = (t, i, a) => {
		for (let o of Dm(t, n)) {
=======
}, Am = (e, t, n) => {
	let r = [], i = (t, i, a) => {
		for (let o of Sm(t, n)) {
>>>>>>> origin/studio_v2
			let t = Math.abs(o - e);
			t <= i && r.push({
				offset: Math.round(o - e),
				distance: t,
				source: a
			});
		}
	};
	return t.siblings.forEach((e) => i(e, 5, "sibling")), i(t.parent, 8, "parent"), r;
<<<<<<< HEAD
}, Im = (e, t, n) => {
	let [r, i] = n === "x" ? ["w", "e"] : ["n", "s"];
	if (t.includes(r)) return q(e, n);
	if (t.includes(i)) return q(e, n) + Em(e, n);
}, Lm = (e, t, n) => {
	let r = (r) => {
		let i = Im(e, t, r);
		return i === void 0 ? 0 : Fm(i, n, r).sort(Mm)[0]?.offset ?? 0;
=======
}, jm = (e, t, n) => {
	let [r, i] = n === "x" ? ["w", "e"] : ["n", "s"];
	if (t.includes(r)) return K(e, n);
	if (t.includes(i)) return K(e, n) + xm(e, n);
}, Mm = (e, t, n) => {
	let r = (r) => {
		let i = jm(e, t, r);
		return i === void 0 ? 0 : Am(i, n, r).sort(Dm)[0]?.offset ?? 0;
>>>>>>> origin/studio_v2
	};
	return {
		dx: r("x"),
		dy: r("y")
	};
<<<<<<< HEAD
}, Rm = .5, zm = (e, t) => {
	let n = [], r = [...t.siblings, t.parent];
	for (let t of ["x", "y"]) {
		let i = t === "x" ? "y" : "x";
		for (let a of Dm(e, t)) {
			let o = r.filter((e) => Dm(e, t).some((e) => Math.abs(e - a) <= Rm));
			if (o.length === 0) continue;
			let s = [e, ...o].map((e) => [q(e, i), q(e, i) + Em(e, i)]);
=======
}, Nm = .5, Pm = (e, t) => {
	let n = [], r = [...t.siblings, t.parent];
	for (let t of ["x", "y"]) {
		let i = t === "x" ? "y" : "x";
		for (let a of Sm(e, t)) {
			let o = r.filter((e) => Sm(e, t).some((e) => Math.abs(e - a) <= Nm));
			if (o.length === 0) continue;
			let s = [e, ...o].map((e) => [K(e, i), K(e, i) + xm(e, i)]);
>>>>>>> origin/studio_v2
			n.push({
				axis: t,
				position: a,
				from: Math.min(...s.map(([e]) => e)),
				to: Math.max(...s.map(([, e]) => e))
			});
		}
	}
<<<<<<< HEAD
	return Hm(n);
}, Bm = (e, t, n) => {
	let r = n === "x" ? "y" : "x", i = t.filter((t) => km(t, e, r)), a = (e) => q(e, n) + Em(e, n);
	return {
		before: i.filter((t) => a(t) <= q(e, n)).sort((e, t) => a(t) - a(e))[0],
		after: i.filter((t) => q(t, n) >= q(e, n) + Em(e, n)).sort((e, t) => q(e, n) - q(t, n))[0]
	};
}, Vm = (e, t) => {
	let n = [];
	for (let r of ["x", "y"]) {
		let { before: i, after: a } = Bm(e, t, r);
		if (!i || !a) continue;
		let o = q(i, r) + Em(i, r), s = q(a, r), c = q(e, r) - o, l = s - (q(e, r) + Em(e, r));
		if (Math.abs(c - l) > 3) continue;
		let u = r === "x" ? "y" : "x", d = q(e, u) + Em(e, u) / 2;
=======
	return Lm(n);
}, Fm = (e, t, n) => {
	let r = n === "x" ? "y" : "x", i = t.filter((t) => wm(t, e, r)), a = (e) => K(e, n) + xm(e, n);
	return {
		before: i.filter((t) => a(t) <= K(e, n)).sort((e, t) => a(t) - a(e))[0],
		after: i.filter((t) => K(t, n) >= K(e, n) + xm(e, n)).sort((e, t) => K(e, n) - K(t, n))[0]
	};
}, Im = (e, t) => {
	let n = [];
	for (let r of ["x", "y"]) {
		let { before: i, after: a } = Fm(e, t, r);
		if (!i || !a) continue;
		let o = K(i, r) + xm(i, r), s = K(a, r), c = K(e, r) - o, l = s - (K(e, r) + xm(e, r));
		if (Math.abs(c - l) > 3) continue;
		let u = r === "x" ? "y" : "x", d = K(e, u) + xm(e, u) / 2;
>>>>>>> origin/studio_v2
		n.push({
			axis: r,
			from: o,
			to: q(e, r),
			across: d
		}, {
			axis: r,
<<<<<<< HEAD
			from: q(e, r) + Em(e, r),
=======
			from: K(e, r) + xm(e, r),
>>>>>>> origin/studio_v2
			to: s,
			across: d
		});
	}
	return n;
<<<<<<< HEAD
}, Hm = (e) => e.filter((t, n) => e.findIndex((e) => e.axis === t.axis && Math.abs(e.position - t.position) <= Rm) === n), Um = (e, t, n) => n?.absolute ? {
=======
}, Lm = (e) => e.filter((t, n) => e.findIndex((e) => e.axis === t.axis && Math.abs(e.position - t.position) <= Nm) === n), Rm = (e, t, n) => n?.absolute ? {
>>>>>>> origin/studio_v2
	x: n.x,
	y: n.y,
	width: n.width,
	height: n.height
<<<<<<< HEAD
} : jt(C(e, n), t), Wm = (e, t, n) => t.flatMap((t) => {
=======
} : jt(C(e, n), t), zm = (e, t, n) => t.flatMap((t) => {
>>>>>>> origin/studio_v2
	let r = E(e.items, t);
	return r ? [{
		original: structuredClone(r.item),
		offset: r.offset,
		measured: n(r.item)
	}] : [];
<<<<<<< HEAD
}), Gm = (e) => $t(e.map((e) => jt(C(e.original, e.measured), e.offset))), Km = (e, t, n, r) => jt(C(t, n && e.kind === "primitive" && t.kind === "primitive" ? Me(e.primitive, t.primitive, n) : n), r), qm = (e, t, n, r, i, a, o) => {
=======
}), Bm = (e) => $t(e.map((e) => jt(C(e.original, e.measured), e.offset))), Vm = (e, t, n, r) => jt(C(t, n && e.kind === "primitive" && t.kind === "primitive" ? Me(e.primitive, t.primitive, n) : n), r), Hm = (e, t, n, r, i, a, o) => {
>>>>>>> origin/studio_v2
	let s = a.offset ?? {
		x: 0,
		y: 0
	}, c = (r, o, s) => Ct(e, {
		mode: "resize",
		handle: t,
		shiftKey: n
	}, r, o, i, {
		...a,
		snapEnabled: s
<<<<<<< HEAD
	}), l = (t) => Km(e, t, a.measured, s), u = c(r.dx, r.dy, a.snapEnabled);
=======
	}), l = (t) => Vm(e, t, a.measured, s), u = c(r.dx, r.dy, a.snapEnabled);
>>>>>>> origin/studio_v2
	if (!o || !a.snapEnabled) return {
		item: u,
		guides: []
	};
<<<<<<< HEAD
	let d = l(u), f = Lm(d, t, o);
	if (f.dx === 0 && f.dy === 0) return {
		item: u,
		guides: zm(d, o)
	};
	let p = l(e), m = (e) => (Im(d, t, e) ?? 0) - (Im(p, t, e) ?? 0), h = c(m("x") + f.dx, m("y") + f.dy, !1);
	return {
		item: h,
		guides: zm(l(h), o)
	};
}, Jm = (e, t, n, r) => {
=======
	let d = l(u), f = Mm(d, t, o);
	if (f.dx === 0 && f.dy === 0) return {
		item: u,
		guides: Pm(d, o)
	};
	let p = l(e), m = (e) => (jm(d, t, e) ?? 0) - (jm(p, t, e) ?? 0), h = c(m("x") + f.dx, m("y") + f.dy, !1);
	return {
		item: h,
		guides: Pm(l(h), o)
	};
}, Um = (e, t, n, r) => {
>>>>>>> origin/studio_v2
	let i = E(e.items, n);
	if (!i) return;
	let a = i.parent?.id, o = Bt(e.items).filter((e) => e.parent?.id === a).filter((e) => !e.item.hidden).filter((e) => !t.includes(e.item.id)).flatMap((e) => {
		let t = T(e.item) ? Vt(e) : jt(C(e.item, r(e.item)), e.offset);
		return t ? [t] : [];
<<<<<<< HEAD
	}), s = i.parent ? Ym(e, i.parent.id) : mt(e);
=======
	}), s = i.parent ? Wm(e, i.parent.id) : mt(e);
>>>>>>> origin/studio_v2
	return s ? {
		siblings: o,
		parent: s
	} : void 0;
<<<<<<< HEAD
}, Ym = (e, t) => {
	let n = E(e.items, t);
	return n && T(n.item) ? jt(C(n.item), n.offset) : void 0;
}, Xm = (e, t, n, r, i, a, o, s) => {
=======
}, Wm = (e, t) => {
	let n = E(e.items, t);
	return n && T(n.item) ? jt(C(n.item), n.offset) : void 0;
}, Gm = (e, t, n, r, i, a, o, s) => {
>>>>>>> origin/studio_v2
	let c = e.find((e) => e.original.id === t);
	if (!c) return [];
	let l = Ct(c.original, { mode: "move" }, n, r, i, {
		snapEnabled: a,
		offset: c.offset,
		measured: c.measured
	}), u = C(c.original, c.measured), d = C(l, c.measured), f = d.x - u.x, p = d.y - u.y;
	if (o && a && !c.original.locked) {
<<<<<<< HEAD
		let t = Gm(e), i = Nm({
=======
		let t = Bm(e), i = Om({
>>>>>>> origin/studio_v2
			...t,
			x: t.x + n,
			y: t.y + r
		}, o, s);
		i.dx !== 0 && (f = n + i.dx), i.dy !== 0 && (p = r + i.dy);
	}
	return e.map((e) => {
		if (e.original.id === t && f === d.x - u.x && p === d.y - u.y) return l;
		let n = structuredClone(e.original);
		return n.locked || w(n, f, p), n;
	});
<<<<<<< HEAD
}, Zm = (e, t, n) => {
=======
}, Km = (e, t, n) => {
>>>>>>> origin/studio_v2
	let r = e.flatMap((e) => {
		let n = t.find((t) => t.id === e.original.id);
		return n ? [jt(C(n, e.measured), e.offset)] : [];
	});
<<<<<<< HEAD
	return r.length > 0 ? zm($t(r), n) : [];
}, Qm = (e, t, n) => {
=======
	return r.length > 0 ? Pm($t(r), n) : [];
}, qm = (e, t, n) => {
>>>>>>> origin/studio_v2
	let r = e.flatMap((e) => {
		let n = t.find((t) => t.id === e.original.id);
		return n ? [jt(C(n, e.measured), e.offset)] : [];
	});
<<<<<<< HEAD
	return r.length > 0 ? Vm($t(r), n.siblings) : [];
}, $m = (e, t, n) => {
	let r = E(e.items, t);
	if (r) return Um(r.item, r.offset, n(r.item));
}, eh = (e, t, n) => {
	let r = t.flatMap((t) => $m(e, t, n) ?? []);
	return r.length > 0 ? $t(r) : void 0;
}, th = (e, t, n, r) => {
	let i = n ? E(e.items, n)?.item : void 0, a = i && T(i) ? i.id : void 0;
	return Bt(e.items).filter((e) => (e.parent?.id ?? void 0) === a).filter((e) => !e.item.hidden).filter((e) => {
		let n = T(e.item) ? Vt(e) : Um(e.item, e.offset, r(e.item));
		return n !== void 0 && Nt(n, t);
	}).map((e) => e.item.id);
}, nh = (e, t) => ({
=======
	return r.length > 0 ? Im($t(r), n.siblings) : [];
}, Jm = (e, t, n) => {
	let r = E(e.items, t);
	if (r) return Rm(r.item, r.offset, n(r.item));
}, Ym = (e, t, n) => {
	let r = t.flatMap((t) => Jm(e, t, n) ?? []);
	return r.length > 0 ? $t(r) : void 0;
}, Xm = (e, t, n, r) => {
	let i = n ? E(e.items, n)?.item : void 0, a = i && T(i) ? i.id : void 0;
	return Bt(e.items).filter((e) => (e.parent?.id ?? void 0) === a).filter((e) => !e.item.hidden).filter((e) => {
		let n = T(e.item) ? Vt(e) : Rm(e.item, e.offset, r(e.item));
		return n !== void 0 && Nt(n, t);
	}).map((e) => e.item.id);
}, Zm = (e, t) => ({
>>>>>>> origin/studio_v2
	x: Math.min(e.x, t.x),
	y: Math.min(e.y, t.y),
	width: Math.abs(t.x - e.x),
	height: Math.abs(t.y - e.y)
<<<<<<< HEAD
}), rh = (e) => {
=======
}), Qm = (e) => {
>>>>>>> origin/studio_v2
	let { origin: t, threshold: n = 0, target: r = window, onActivate: i, onMove: a, onEnd: o, onCancel: s } = e, c = !1, l = () => {
		r.removeEventListener("pointermove", u), r.removeEventListener("pointerup", d), r.removeEventListener("pointercancel", f);
	}, u = (e) => {
		if (!c) {
			if (Math.hypot(e.clientX - t.clientX, e.clientY - t.clientY) < n) return;
			c = !0, i?.(e);
		}
		a?.(e);
	}, d = (e) => {
		l(), o?.(e, c);
	}, f = () => {
		l(), s?.();
	};
	return r.addEventListener("pointermove", u), r.addEventListener("pointerup", d), r.addEventListener("pointercancel", f), l;
<<<<<<< HEAD
}, ih = (e) => Array.isArray(e) && e.length === 2 && e.every((e) => typeof e == "number"), ah = (e) => Array.isArray(e) ? e.filter(ih).map(([e, t]) => [e, t]) : [], oh = (e) => e.length < 256, sh = (e) => e.length > 3, ch = (e) => {
	if (!oh(e) || e.length === 0) return e;
	let [t, n] = e[e.length - 1], [r, i] = e[0];
	return [...e, [Math.round((t + r) / 2), Math.round((n + i) / 2)]];
}, lh = (e, t) => sh(e) ? e.filter((e, n) => n !== t) : e, uh = (e, t, n, r) => e.map((e, i) => i === t ? n === 0 ? [r, e[1]] : [e[0], r] : e), dh = (e, t, n) => e.map((e, r) => r === t ? n : e), fh = (e, t, n) => oh(e) ? [
	...e.slice(0, t + 1),
	n,
	...e.slice(t + 1)
] : e, ph = (e, t) => [Math.round((e[0] + t[0]) / 2), Math.round((e[1] + t[1]) / 2)], mh = (e) => {
	if (e.type === "polygon") return ah(e.points);
	if (e.type === "line") return [[e.x_start, e.y_start], [e.x_end, e.y_end]];
}, hh = (e, t) => {
=======
}, $m = (e) => Array.isArray(e) && e.length === 2 && e.every((e) => typeof e == "number"), eh = (e) => Array.isArray(e) ? e.filter($m).map(([e, t]) => [e, t]) : [], th = (e) => e.length < 256, nh = (e) => e.length > 3, rh = (e) => {
	if (!th(e) || e.length === 0) return e;
	let [t, n] = e[e.length - 1], [r, i] = e[0];
	return [...e, [Math.round((t + r) / 2), Math.round((n + i) / 2)]];
}, ih = (e, t) => nh(e) ? e.filter((e, n) => n !== t) : e, ah = (e, t, n, r) => e.map((e, i) => i === t ? n === 0 ? [r, e[1]] : [e[0], r] : e), oh = (e, t, n) => e.map((e, r) => r === t ? n : e), sh = (e, t, n) => th(e) ? [
	...e.slice(0, t + 1),
	n,
	...e.slice(t + 1)
] : e, ch = (e, t) => [Math.round((e[0] + t[0]) / 2), Math.round((e[1] + t[1]) / 2)], lh = (e) => {
	if (e.type === "polygon") return eh(e.points);
	if (e.type === "line") return [[e.x_start, e.y_start], [e.x_end, e.y_end]];
}, uh = (e, t) => {
>>>>>>> origin/studio_v2
	if (e.type === "polygon") return {
		...e,
		points: t
	};
	if (e.type === "line" && t.length === 2) {
		let [[n, r], [i, a]] = t;
		return {
			...e,
			x_start: n,
			y_start: r,
			x_end: i,
			y_end: a
		};
	}
	return e;
};
//#endregion
//#region \0@oxc-project+runtime@0.146.0/helpers/esm/decorate.js
function J(e, t, n, r) {
	var i = arguments.length, a = i < 3 ? t : r === null ? r = Object.getOwnPropertyDescriptor(t, n) : r, o;
	if (typeof Reflect == "object" && typeof Reflect.decorate == "function") a = Reflect.decorate(e, t, n, r);
	else for (var s = e.length - 1; s >= 0; s--) (o = e[s]) && (a = (i < 3 ? o(a) : i > 3 ? o(t, n, a) : o(t, n)) || a);
	return i > 3 && a && Object.defineProperty(t, n, a), a;
}
//#endregion
//#region src/ods-region-layer.ts
<<<<<<< HEAD
var gh = (e) => ({
=======
var dh = (e) => ({
>>>>>>> origin/studio_v2
	left: `${e.x}px`,
	top: `${e.y}px`,
	width: `${e.width}px`,
	height: `${e.height}px`
<<<<<<< HEAD
}), _h = class extends R {
=======
}), fh = class extends R {
>>>>>>> origin/studio_v2
	constructor(...e) {
		super(...e), this.step = "layout", this.selectedRegionId = "", this.onKeyDown = (e) => {
			e.key === "Escape" && this.corner && this.stopJoining();
		};
	}
	static {
		this.styles = [G, F`
      :host {
        position: absolute;
        inset: 0;
        pointer-events: none;
      }
      button {
        position: absolute;
        box-sizing: border-box;
        padding: 0;
        pointer-events: auto;
        cursor: pointer;
        background: transparent;
        color: var(--studio-text);
      }
      .cell {
        border: calc(1px * var(--ui, 1)) dashed var(--studio-accent);
      }
      .cell.joined {
        border-color: transparent;
      }
      .cell:hover,
      .cell.in-rectangle {
        background: var(--studio-accent-soft);
      }
      .cell.corner {
        background: var(--studio-accent-soft);
        border-style: solid;
      }
      .cell.in-rectangle.invalid {
        background: color-mix(
          in srgb,
          var(--error-color, #db4437) 18%,
          transparent
        );
        border-color: var(--error-color, #db4437);
      }
      .outline {
        position: absolute;
        box-sizing: border-box;
        border: calc(2px * var(--ui, 1)) solid var(--studio-accent);
        pointer-events: none;
      }
      .outline {
        display: grid;
        place-content: center;
        justify-items: center;
        gap: calc(2px * var(--ui, 1));
        color: var(--studio-text);
      }
      .letter {
        font-size: calc(26px * var(--ui, 1));
        font-weight: 700;
      }
      .size {
        color: var(--studio-muted);
        font: calc(10px * var(--ui, 1)) var(--code-font-family, monospace);
      }
      .outline.selected {
        background: var(--studio-accent-soft);
        box-shadow: 0 0 0 calc(2px * var(--ui, 1)) var(--studio-accent);
      }
      /* A region with a widget draws nothing of its own, so the picture is what will be
         rendered; only an empty region is marked, and the selected one is outlined. */
      .slot {
        border: 0;
      }
      .slot:hover {
        box-shadow: inset 0 0 0 calc(1px * var(--ui, 1)) var(--studio-accent);
      }
      .slot.empty {
        border: calc(1px * var(--ui, 1)) dashed var(--studio-accent);
        background: color-mix(in srgb, var(--studio-surface) 70%, transparent);
      }
      .slot.empty:hover {
        background: var(--studio-accent-soft);
        box-shadow: none;
      }
      .slot.selected {
        border: calc(2px * var(--ui, 1)) solid var(--studio-accent);
        box-shadow: none;
      }
      .slot.empty.selected {
        background: var(--studio-accent-soft);
      }
      .slot-label {
        position: absolute;
        top: 0;
        left: 0;
        max-width: 100%;
        padding: calc(2px * var(--ui, 1)) calc(6px * var(--ui, 1));
        overflow: hidden;
        background: var(--studio-accent);
        color: var(--studio-on-accent, #fff);
        font-size: calc(11px * var(--ui, 1));
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .slot-empty {
        display: grid;
        gap: calc(4px * var(--ui, 1));
        place-items: center;
        font-size: calc(12px * var(--ui, 1));
      }
      .slot-empty ha-icon {
        --mdc-icon-size: calc(28px * var(--ui, 1));
        color: var(--studio-accent);
      }
      .status {
        position: absolute;
        bottom: calc(8px * var(--ui, 1));
        left: 50%;
        padding: calc(4px * var(--ui, 1)) calc(10px * var(--ui, 1));
        border-radius: 999px;
        background: var(--studio-text);
        color: var(--studio-surface);
        font-size: calc(12px * var(--ui, 1));
        transform: translateX(-50%);
        white-space: nowrap;
      }
    `];
	}
	connectedCallback() {
		super.connectedCallback(), window.addEventListener("keydown", this.onKeyDown);
	}
	disconnectedCallback() {
		super.disconnectedCallback(), window.removeEventListener("keydown", this.onKeyDown);
	}
	willUpdate(e) {
		(e.has("step") || this.gridChanged(e.get("dashboard"))) && this.stopJoining(), this.framesMatchLayout() && (this.placed = this.dashboard);
	}
	framesMatchLayout() {
		let { frames: e, layout: t } = this;
		if (!e || !t) return !1;
		let n = new Set(e.regions.map((e) => e.id));
		return e.cells.length === t.columns * t.rows && n.size === t.regions.length && t.regions.every((e) => n.has(e.id));
	}
	gridChanged(e) {
		return e ? JSON.stringify(e.layout) !== JSON.stringify(this.layout) : !1;
	}
	get layout() {
		return this.dashboard.layout;
	}
	hoverCell(e) {
		this.hover = e;
	}
	stopJoining() {
		this.corner = void 0, this.hover = void 0;
	}
	cellAt(e, t) {
		return {
			row: Math.floor(e / t.columns),
			column: e % t.columns
		};
	}
	isCorner(e) {
		return this.corner?.row === e.row && this.corner.column === e.column;
	}
	get joining() {
		if (!(!this.corner || !this.hover)) return fp(this.corner, this.hover);
	}
	isInJoin(e) {
		let t = this.joining;
		return t ? e.row >= t.row && e.row < t.row + t.rowSpan && e.column >= t.column && e.column < t.column + t.columnSpan : !1;
	}
	isInJoinedRegion(e, t) {
		let n = dp(t, e);
		return n !== void 0 && (n.rowSpan > 1 || n.columnSpan > 1);
	}
	joinIsValid(e) {
		let t = this.joining;
<<<<<<< HEAD
		return t !== void 0 && yp(e, t);
	}
	onCellClick(e, t) {
		let n = dp(t, e);
=======
		return t !== void 0 && _p(e, t);
	}
	onCellClick(e, t) {
		if (!this.framesMatchLayout()) return;
		let n = cp(t, e);
>>>>>>> origin/studio_v2
		if (!this.corner) {
			this.corner = e, n && W(this, "region-select", { regionId: n.id });
			return;
		}
		let r = fp(this.corner, e);
		if (r.rowSpan === 1 && r.columnSpan === 1) {
			this.stopJoining();
			return;
		}
<<<<<<< HEAD
		yp(t, r) && (this.stopJoining(), W(this, "regions-merge", { rectangle: r }));
	}
	onCellDoubleClick(e, t) {
		let n = dp(t, e);
		n && this.isInJoinedRegion(e, t) && (this.stopJoining(), W(this, "region-split", { regionId: n.id }));
	}
	onSlotClick(e) {
		W(this, "region-select", { regionId: e });
=======
		_p(t, r) && (this.stopJoining(), U(this, "regions-merge", { rectangle: r }));
	}
	onCellDoubleClick(e, t) {
		if (!this.framesMatchLayout()) return;
		let n = cp(t, e);
		n && this.isInJoinedRegion(e, t) && (this.stopJoining(), U(this, "region-split", { regionId: n.id }));
	}
	onSlotClick(e) {
		this.layout?.regions.some(({ id: t }) => t === e) && U(this, "region-select", { regionId: e });
>>>>>>> origin/studio_v2
	}
	renderCell(e, t, n) {
		let r = this.cellAt(t, n), a = this.isInJoin(r);
		return I`
      <button
        type="button"
        class=${[
			"cell",
			this.isCorner(r) ? "corner" : "",
			a ? "in-rectangle" : "",
			this.isInJoinedRegion(r, n) ? "joined" : "",
			a && !this.joinIsValid(n) ? "invalid" : ""
		].join(" ")}
<<<<<<< HEAD
        style=${H(gh(e))}
=======
        style=${H(dh(e))}
>>>>>>> origin/studio_v2
        aria-label=${i.basic.cell(r.row + 1, r.column + 1)}
        @pointerenter=${() => this.hoverCell(r)}
        @click=${() => this.onCellClick(r, n)}
        @dblclick=${() => this.onCellDoubleClick(r, n)}
      ></button>
    `;
	}
	renderOutline(e, t, n) {
		let r = e.regions.find((e) => e.id === t.id);
		return r ? I`
      <div
        class="outline ${t.id === this.selectedRegionId ? "selected" : ""}"
<<<<<<< HEAD
        style=${H(gh(r))}
=======
        style=${H(dh(r))}
>>>>>>> origin/studio_v2
      >
        <span class="letter">${ap(n)}</span>
        <span class="size">
          ${i.basic.regionSize(t.columnSpan, t.rowSpan)}
        </span>
      </div>
    ` : L;
	}
	renderLayoutStep(e, t) {
		return I`
      ${this.placed?.layout?.regions.map((t, n) => this.renderOutline(e, t, n))}
      ${e.cells.map((e, n) => this.renderCell(e, n, t))}
      ${this.renderStatus(t)}
    `;
	}
	statusMessage(e) {
		if (this.corner) return this.joining !== void 0 && !this.joinIsValid(e) ? i.basic.joinInvalid : i.basic.joinStarted;
	}
	renderStatus(e) {
		let t = this.statusMessage(e);
		return t ? I`
      <div class="status" role="status">${t}</div>
    ` : L;
	}
	placedWidget(e) {
		return Tp(this.placed ?? this.dashboard, e);
	}
	renderSlotContent(e, t) {
<<<<<<< HEAD
		let n = Ap(this.dashboard, e);
=======
		let n = this.placedWidget(e);
>>>>>>> origin/studio_v2
		return n ? e === this.selectedRegionId ? I`
      <span class="slot-label">${n.name}</span>
    ` : L : I`
        <span class="slot-empty">
          <span class="letter">${t}</span>
          <span>${i.basic.emptyRegion}</span>
        </span>
      `;
	}
	renderSlot(e, t, n) {
<<<<<<< HEAD
		let r = !Ap(this.dashboard, t), a = t === this.selectedRegionId;
=======
		let r = !this.placedWidget(t), a = t === this.selectedRegionId;
>>>>>>> origin/studio_v2
		return I`
      <button
        type="button"
        class=${[
			"slot",
			r ? "empty" : "",
			a ? "selected" : ""
		].join(" ")}
        data-region-id=${t}
<<<<<<< HEAD
        style=${H(gh(e))}
=======
        style=${H(dh(e))}
>>>>>>> origin/studio_v2
        aria-label=${i.basic.region(n)}
        aria-pressed=${a ? "true" : "false"}
        @click=${() => this.onSlotClick(t)}
      >
        ${this.renderSlotContent(t, n)}
      </button>
    `;
	}
	renderWidgetsStep(e) {
		return I`
      ${e.regions.map((e, t) => this.renderSlot(e, e.id, ap(t)))}
    `;
	}
	render() {
		let e = this.layout, t = this.frames;
		return !e || !t ? L : this.step === "layout" ? this.renderLayoutStep(t, e) : this.renderWidgetsStep(t);
	}
};
<<<<<<< HEAD
J([B({ attribute: !1 })], _h.prototype, "dashboard", void 0), J([B({ attribute: !1 })], _h.prototype, "frames", void 0), J([B()], _h.prototype, "step", void 0), J([B()], _h.prototype, "selectedRegionId", void 0), J([V()], _h.prototype, "corner", void 0), J([V()], _h.prototype, "hover", void 0), _h = J([z("ods-region-layer")], _h);
//#endregion
//#region src/ods-zoom-bar.ts
var vh = [
=======
q([B({ attribute: !1 })], fh.prototype, "dashboard", void 0), q([B({ attribute: !1 })], fh.prototype, "frames", void 0), q([B()], fh.prototype, "step", void 0), q([B()], fh.prototype, "selectedRegionId", void 0), q([V()], fh.prototype, "corner", void 0), q([V()], fh.prototype, "hover", void 0), fh = q([z("ods-region-layer")], fh);
//#endregion
//#region src/ods-zoom-bar.ts
var ph = [
>>>>>>> origin/studio_v2
	.5,
	1,
	2,
	3
<<<<<<< HEAD
], yh = class extends R {
=======
], mh = class extends R {
>>>>>>> origin/studio_v2
	constructor(...e) {
		super(...e), this.zoom = 1;
	}
	static {
		this.styles = [G, F`
      :host {
        display: contents;
      }
      .zoom-controls {
        position: absolute;
        right: 16px;
        bottom: 14px;
        display: flex;
        align-items: center;
        padding: 4px;
        border: 1px solid var(--studio-border);
        border-radius: 9px;
        background: var(--studio-surface);
        box-shadow: 0 8px 24px rgba(28, 38, 48, 0.14);
      }
      .zoom-controls button {
        min-width: 34px;
        height: 30px;
        padding: 0 8px;
        border: 0;
        border-radius: 6px;
        background: transparent;
        color: var(--studio-muted);
        font-size: 11px;
      }
      .zoom-controls button:hover {
        color: var(--studio-text);
        background: var(--secondary-background-color, #eef1f4);
      }
      .zoom-controls button.active {
        color: #fff;
        background: var(--studio-accent);
      }
      @media (max-width: 900px) {
        .zoom-controls {
          right: 8px;
          bottom: 8px;
        }
        .zoom-controls button:nth-of-type(2),
        .zoom-controls button:nth-of-type(4) {
          display: none;
        }
      }
    `];
	}
	zoomTo(e) {
		W(this, "zoom-change", { zoom: e });
	}
	step(e) {
		W(this, "zoom-step", { direction: e });
	}
	render() {
		return I`
      <div class="zoom-controls">
        <button aria-label=${i.zoom.out} @click=${() => this.step(-1)}>
          −
        </button>
<<<<<<< HEAD
        ${vh.map((e) => I`
=======
        ${ph.map((e) => I`
>>>>>>> origin/studio_v2
            <button
              class=${this.zoom === e ? "active" : ""}
              aria-label=${i.zoom.preset(e)}
              @click=${() => this.zoomTo(e)}
            >
              ${i.zoom.preset(e)}
            </button>
          `)}
        <button aria-label=${i.zoom.in} @click=${() => this.step(1)}>
          +
        </button>
        <button
          aria-label=${i.zoom.reset}
          @click=${() => W(this, "zoom-reset")}
        >
          ${i.zoom.reset}
        </button>
        <button
          aria-label=${i.zoom.fit}
          @click=${() => W(this, "zoom-fit")}
        >
          ${i.zoom.fit}
        </button>
      </div>
    `;
	}
};
<<<<<<< HEAD
J([B({ type: Number })], yh.prototype, "zoom", void 0), yh = J([z("ods-zoom-bar")], yh);
//#endregion
//#region src/ods-canvas.ts
var bh = 3, xh = 1, Sh = (e, t) => ({
=======
q([B({ type: Number })], mh.prototype, "zoom", void 0), mh = q([z("ods-zoom-bar")], mh);
//#endregion
//#region src/ods-canvas.ts
var hh = 3, gh = 1, _h = (e, t) => ({
>>>>>>> origin/studio_v2
	left: `${e.x / t.width * 100}%`,
	top: `${e.y / t.height * 100}%`,
	width: `${e.width / t.width * 100}%`,
	height: `${e.height / t.height * 100}%`
<<<<<<< HEAD
}), Ch = [
=======
}), vh = [
>>>>>>> origin/studio_v2
	"align-left",
	"align-center",
	"align-right",
	"align-top",
	"align-middle",
	"align-bottom"
<<<<<<< HEAD
], wh = ["distribute-horizontal", "distribute-vertical"], Th = [
=======
], yh = ["distribute-horizontal", "distribute-vertical"], bh = [
>>>>>>> origin/studio_v2
	"bring-to-front",
	"move-up",
	"move-down",
	"send-to-back"
], Y = class extends R {
	constructor(...e) {
		super(...e), this.widgets = [], this.primitives = [], this.selectedItemId = "", this.selectedItemIds = [], this.enteredGroupId = "", this.snapEnabled = !0, this.alignTo = "selection", this.acceptingDrop = !1, this.canUndo = !1, this.canRedo = !1, this.basicStep = "layout", this.selectedRegionId = "", this.viewport = ks, this.dropContainerId = "", this.guides = [], this.spacing = [], this.panMode = !0, this.gridVisible = !0, this.spaceHeld = !1, this.onSpaceDown = (e) => {
			e.key !== " " || Ld(e, this.focusSource.isPointer) || (e.preventDefault(), this.spaceHeld = !0);
		}, this.onSpaceUp = (e) => {
			e.key === " " && this.releaseSpace();
		}, this.releaseSpace = () => {
			this.spaceHeld = !1;
		}, this.measure = (e) => {
			let t = this.measureSize(e);
			return t && this.isPlacedByExpression(e) ? {
				...t,
				absolute: !0
			} : t;
		}, this.measureSize = (e) => {
			let t = this.resizing;
			if (t?.original.id === e.id) return this.remeasure(t.original, e, t.measured);
			let n = this.preview?.itemBounds[e.id];
			if (!n || e.kind !== "primitive") return n;
			let r = D(this.preview?.composedFrom.items ?? [], e.id);
			return this.remeasure(r, e, n);
		};
	}
	static {
		this.styles = [G, F`
      :host {
        display: contents;
      }
      .workspace {
        min-width: 0;
        min-height: 0;
        display: grid;
        grid-template-rows: 42px 40px minmax(0, 1fr);
        background: var(--primary-background-color, #f4f6f8);
        color: var(--studio-text);
        overflow: hidden;
      }
      .workspace.basic {
        grid-template-rows: 42px minmax(0, 1fr);
      }
      .history-controls {
        flex: none;
        display: flex;
        align-items: center;
        gap: 2px;
        margin-inline-start: auto;
      }
      .history-controls button,
      .arrange-bar button {
        width: 30px;
        height: 30px;
        display: grid;
        place-items: center;
        padding: 0;
        border: 0;
        border-radius: 6px;
        background: transparent;
        color: var(--studio-muted);
      }
      .history-controls button:hover:not(:disabled),
      .arrange-bar button:hover:not(:disabled) {
        color: var(--studio-text);
        background: var(--secondary-background-color, #eef1f4);
      }
      .history-controls button:disabled,
      .arrange-bar button:disabled {
        cursor: default;
        opacity: 0.32;
      }
      .history-controls ha-icon,
      .arrange-bar ha-icon {
        width: 16px;
        height: 16px;
        --mdc-icon-size: 16px;
      }
      .workspace-meta {
        display: flex;
        align-items: center;
        gap: 16px;
        padding: 0 16px;
        border-bottom: 1px solid var(--studio-border);
        color: var(--studio-muted);
        background: var(--studio-surface);
        font: 11px var(--code-font-family, monospace);
      }
      .tool-toggle {
        display: inline-flex;
        flex: none;
        align-items: center;
        gap: 6px;
        min-height: 28px;
        padding: 0 9px;
        border: 1px solid var(--studio-border);
        border-radius: 7px;
        background: var(--studio-surface);
        color: var(--studio-muted);
        font-size: 10px;
        line-height: 1;
        white-space: nowrap;
      }
      .arrange-bar {
        display: flex;
        align-items: center;
        gap: 2px;
        padding: 0 16px;
        overflow-x: auto;
        border-bottom: 1px solid var(--studio-border);
        background: var(--studio-surface);
      }
      .arrange-bar .separator {
        flex: none;
        width: 1px;
        height: 18px;
        margin: 0 8px;
        background: var(--studio-border);
      }
      .arrange-bar button[aria-pressed="true"] {
        color: var(--studio-accent);
        background: var(--studio-accent-soft);
      }
      .tool-toggle ha-icon {
        width: 14px;
        height: 14px;
        --mdc-icon-size: 14px;
      }
      .tool-toggle.active {
        color: var(--studio-accent);
        border-color: color-mix(
          in srgb,
          var(--studio-accent) 65%,
          var(--studio-border)
        );
        background: var(--studio-accent-soft);
      }
      .zoom-readout {
        min-width: 42px;
        text-align: right;
        color: var(--studio-text);
      }
      .canvas-stage {
        position: relative;
        min-width: 0;
        min-height: 0;
        overflow: hidden;
        overflow-anchor: none;
        overscroll-behavior: contain;
        contain: layout paint;
        background-color: var(--secondary-background-color, #eef1f4);
        background-image: radial-gradient(
          circle,
          color-mix(in srgb, var(--studio-muted) 27%, transparent) 0.8px,
          transparent 0.9px
        );
        background-size: 18px 18px;
      }
      .canvas-stage.accepting-drop {
        box-shadow: inset 0 0 0 3px var(--studio-accent);
      }
      .canvas-viewport {
        position: absolute;
        left: 50%;
        top: 50%;
        transform-origin: center;
        overflow-anchor: none;
      }
      .view-drag,
      .view-drag .selection {
        cursor: grab;
      }
      .canvas {
        --line: calc(1px * var(--ui, 1));
        --line-strong: calc(2px * var(--ui, 1));
        position: absolute;
        left: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
        background: #fff;
        box-shadow: 0 14px 38px rgba(28, 38, 48, 0.18);
        user-select: none;
        touch-action: none;
        overflow-anchor: none;
      }
      .canvas > img,
      .canvas-placeholder {
        position: absolute;
        inset: 0;
        display: block;
        width: 100%;
        height: 100%;
      }
      .canvas-placeholder {
        display: grid;
        place-items: center;
        color: #59636b;
        background: #fff;
      }
      .clip-frame {
        position: absolute;
        z-index: 2;
        inset: 0;
        box-shadow: 0 0 0 var(--line) rgba(8, 15, 24, 0.7);
        pointer-events: none;
      }
      .working-area {
        position: absolute;
        pointer-events: none;
        z-index: 2;
        border: var(--line) dashed rgba(3, 169, 244, 0.72);
        background-image: radial-gradient(
          circle,
          rgba(3, 169, 244, 0.22) 0.7px,
          transparent 0.8px
        );
        background-size: max(12px, var(--snap-size)) max(12px, var(--snap-size));
      }
      .working-area.no-grid {
        background-image: none;
      }
      .selection {
        position: absolute;
        z-index: 3;
        min-width: calc(3px * var(--ui, 1));
        min-height: calc(3px * var(--ui, 1));
        /* Badges are placed from the border box, which this width must not move. */
        --border: var(--line);
        border: var(--border) solid transparent;
        cursor: move;
        touch-action: none;
      }
      /* A dashed outline just outside the element, so hovering never moves its border. */
      .selection:hover {
        outline: var(--line) dashed rgba(3, 169, 244, 0.65);
        outline-offset: calc(2px * var(--ui, 1));
      }
      .selection.selected {
        --border: var(--line-strong);
        border: var(--border) solid #00aef0;
        box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.9);
      }
      .selection.container {
        z-index: 2;
        border-color: transparent;
      }
      .selection.container:hover {
        border-color: rgba(3, 169, 244, 0.5);
      }
      .selection.holds-selection {
        --border: var(--line);
        border: var(--border) solid rgba(3, 169, 244, 0.7);
      }
      .selection.group {
        border-style: dashed;
      }
      .selection.entered {
        --border: var(--line-strong);
        border: var(--border) dashed #00aef0;
        background: rgba(3, 169, 244, 0.05);
      }
      .selection.drop-target {
        --border: var(--line-strong);
        border: var(--border) solid #00aef0;
        background: rgba(3, 169, 244, 0.14);
      }
      .group-hint {
        position: absolute;
        left: 0;
        bottom: calc(100% + 6px * var(--ui, 1));
        min-width: max-content;
        transform: scale(var(--ui, 1));
        transform-origin: left bottom;
        padding: 2px 7px;
        border-radius: 4px;
        color: #fff;
        background: #283746;
        font-size: 10px;
        pointer-events: none;
      }
      .multi-selection {
        position: absolute;
        z-index: 5;
        border: var(--line-strong) dashed #00aef0;
        pointer-events: none;
      }
      .guide {
        position: absolute;
        z-index: 7;
        border: 0 dashed #e91e8c;
        pointer-events: none;
      }
      .spacing {
        position: absolute;
        z-index: 7;
        border: 0 solid #e91e8c;
        pointer-events: none;
      }
      .spacing.horizontal {
        height: 0;
        border-top-width: var(--line);
      }
      .spacing.vertical {
        width: 0;
        border-left-width: var(--line);
      }
      .spacing span {
        position: absolute;
        padding: 1px 4px;
        border-radius: 3px;
        color: #fff;
        background: #e91e8c;
        font: 700 9px/1.2 var(--code-font-family, monospace);
        transform: translate(-50%, -50%) scale(var(--ui, 1));
      }
      .spacing.horizontal span {
        left: 50%;
        top: 0;
      }
      .spacing.vertical span {
        left: 0;
        top: 50%;
      }
      .guide.vertical {
        width: 0;
        border-left-width: var(--line);
      }
      .guide.horizontal {
        height: 0;
        border-top-width: var(--line);
      }
      .marquee {
        position: absolute;
        z-index: 6;
        border: var(--line) solid #00aef0;
        background: rgba(0, 174, 240, 0.12);
        pointer-events: none;
      }
      .selection.locked {
        cursor: default;
        border-style: dashed;
      }
      .selection.hidden {
        background: rgba(3, 169, 244, 0.09);
        --border: var(--line);
        border: var(--border) dashed rgba(3, 169, 244, 0.75);
      }
      .hidden-label {
        position: absolute;
        left: calc(3px - var(--border));
        top: calc(3px - var(--border));
        transform: scale(var(--ui, 1));
        transform-origin: left top;
        color: #006d99;
        background: rgba(255, 255, 255, 0.9);
        padding: 1px 4px;
        font-size: 8px;
      }
      .lock-badge {
        position: absolute;
        right: calc(2px - var(--border));
        top: calc(2px - var(--border));
        width: 15px;
        height: 15px;
        padding: 2px;
        color: #fff;
        background: #283746;
        border-radius: 3px;
      }
      .resize-handle {
        position: absolute;
        z-index: 7;
        width: calc(8px * var(--ui, 1));
        height: calc(8px * var(--ui, 1));
        padding: 0;
        border: var(--line) solid #00aef0;
        border-radius: 1px;
        background: #fff;
        box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.85);
        touch-action: none;
      }
      .resize-handle::after,
      .point-handle::after {
        content: "";
        position: absolute;
        inset: calc(-6px * var(--ui, 1));
      }
      .rotate-handle {
        position: absolute;
        z-index: 7;
        left: 50%;
        top: calc(-22px * var(--ui, 1));
        width: calc(10px * var(--ui, 1));
        height: calc(10px * var(--ui, 1));
        padding: 0;
        border: var(--line) solid #00aef0;
        border-radius: 50%;
        background: #fff;
        box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.85);
        transform: translate(-50%, -50%);
        cursor: grab;
        touch-action: none;
      }
      /* The stem that joins the handle to the frame. */
      .rotate-handle::before {
        content: "";
        position: absolute;
        left: 50%;
        top: 100%;
        height: calc(17px * var(--ui, 1));
        border-left: var(--line) solid #00aef0;
        transform: translateX(-50%);
      }
      .rotate-handle::after {
        content: "";
        position: absolute;
        inset: calc(-6px * var(--ui, 1));
      }
      .edge-add {
        position: absolute;
        z-index: 7;
        display: grid;
        place-items: center;
        width: calc(12px * var(--ui, 1));
        height: calc(12px * var(--ui, 1));
        padding: 0;
        border: var(--line) dashed #00aef0;
        border-radius: 50%;
        color: #00aef0;
        background: rgba(255, 255, 255, 0.92);
        transform: translate(-50%, -50%);
        cursor: crosshair;
        touch-action: none;
      }
      .edge-add::before {
        content: "+";
        font: 700 calc(11px * var(--ui, 1)) / 1 sans-serif;
      }
      .edge-add::after {
        content: "";
        position: absolute;
        inset: calc(-4px * var(--ui, 1));
      }
      .point-handle {
        position: absolute;
        z-index: 8;
        width: calc(11px * var(--ui, 1));
        height: calc(11px * var(--ui, 1));
        padding: 0;
        border: var(--line-strong) solid #00aef0;
        border-radius: 50%;
        background: #fff;
        box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.85);
        transform: translate(-50%, -50%);
        /* A cross, not the arrows that move a whole element: this edits one point. */
        cursor: crosshair;
        touch-action: none;
      }
      .resize-nw {
        left: 0;
        top: 0;
        transform: translate(-50%, -50%);
        cursor: nwse-resize;
      }
      .resize-n {
        left: 50%;
        top: 0;
        transform: translate(-50%, -50%);
        cursor: ns-resize;
      }
      .resize-ne {
        right: 0;
        top: 0;
        transform: translate(50%, -50%);
        cursor: nesw-resize;
      }
      .resize-e {
        right: 0;
        top: 50%;
        transform: translate(50%, -50%);
        cursor: ew-resize;
      }
      .resize-se {
        right: 0;
        bottom: 0;
        transform: translate(50%, 50%);
        cursor: nwse-resize;
      }
      .resize-s {
        left: 50%;
        bottom: 0;
        transform: translate(-50%, 50%);
        cursor: ns-resize;
      }
      .resize-sw {
        left: 0;
        bottom: 0;
        transform: translate(-50%, 50%);
        cursor: nesw-resize;
      }
      .resize-w {
        left: 0;
        top: 50%;
        transform: translate(-50%, -50%);
        cursor: ew-resize;
      }
      .selection-size {
        position: absolute;
        z-index: 6;
        left: 50%;
        top: calc(100% + 9px * var(--ui, 1));
        transform: translateX(-50%) scale(var(--ui, 1));
        transform-origin: top center;
        min-width: max-content;
        padding: 2px 7px;
        border: var(--line) solid #2788b8;
        border-radius: 999px;
        color: #9cddff;
        background: #102033;
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.28);
        font: 700 10px/1.2 var(--code-font-family, monospace);
        white-space: nowrap;
        pointer-events: none;
      }
      /* The frame of a turned item is turned too; its label stays upright. */
      .selection.turned .selection-size {
        transform: translateX(-50%) scale(var(--ui, 1))
          rotate(calc(-1 * var(--turn)));
      }
      @media (max-width: 900px) {
        .workspace-meta {
          gap: 8px;
          padding: 0 8px;
        }
        .workspace-meta > span:nth-child(2),
        .workspace-meta > span:nth-child(3) {
          display: none;
        }
      }
    `];
	}
	connectedCallback() {
		super.connectedCallback(), window.addEventListener("keydown", this.onSpaceDown), window.addEventListener("keyup", this.onSpaceUp), window.addEventListener("blur", this.releaseSpace);
	}
	disconnectedCallback() {
		super.disconnectedCallback(), window.removeEventListener("keydown", this.onSpaceDown), window.removeEventListener("keyup", this.onSpaceUp), window.removeEventListener("blur", this.releaseSpace), this.stopGesture?.();
	}
	displayPointAt(e, t) {
		let n = this.canvas;
		if (!n) return;
		let r = n.getBoundingClientRect();
		if (e < r.left || e > r.right || t < r.top || t > r.bottom) return;
		let { width: i, height: a } = this.dashboard.display;
		return {
			x: (e - r.left) / r.width * i,
			y: (t - r.top) / r.height * a
		};
	}
	get isBasic() {
		return this.dashboard.mode === "basic";
	}
	setViewport(e) {
		W(this, "viewport-change", e);
	}
	resetView() {
		this.setViewport(ks);
	}
	get stageSize() {
		let e = this.stage;
		if (e) return {
			width: e.clientWidth,
			height: e.clientHeight
		};
	}
	fitView() {
		let e = this.stageSize;
		e && this.setViewport(Ps(e, this.dashboard.display));
	}
	toggleFitView() {
		let e = this.stageSize;
		e && this.setViewport(Is(this.viewport, e, this.dashboard.display));
	}
	stagePoint(e, t) {
		let n = this.stage?.getBoundingClientRect();
		return n ? {
			x: e - n.left - n.width / 2,
			y: t - n.top - n.height / 2
		} : {
			x: 0,
			y: 0
		};
	}
	onWheel(e) {
		e.preventDefault();
		let t = this.stagePoint(e.clientX, e.clientY);
		this.setViewport(Ws(this.viewport, e, t, this.panMode));
	}
	startsViewDrag(e, t = !1) {
<<<<<<< HEAD
		return e.button === xh ? !0 : e.button === 0 ? this.spaceHeld || t && (e.ctrlKey || e.metaKey) : !1;
=======
		return e.button === gh ? !0 : e.button === 0 ? this.spaceHeld || t && (e.ctrlKey || e.metaKey) : !1;
>>>>>>> origin/studio_v2
	}
	onStagePointerDown(e) {
		if (!this.startsViewDrag(e, !0)) {
			this.releaseRegion(e);
			return;
		}
		e.preventDefault();
		let t = e;
<<<<<<< HEAD
		this.stopGesture?.(), this.stopGesture = rh({
=======
		this.stopGesture?.(), this.stopGesture = Qm({
>>>>>>> origin/studio_v2
			origin: e,
			onMove: (e) => {
				this.setViewport(Ns(this.viewport, e.clientX - t.clientX, e.clientY - t.clientY)), t = e;
			}
		});
	}
	releaseRegion(e) {
		if (!this.isBasic || e.button !== 0) return;
		let t = e.target;
		t instanceof Element && t.closest("ods-region-layer, ods-zoom-bar") || W(this, "region-select", { regionId: "" });
	}
	toggleGrid() {
		this.gridVisible = !this.gridVisible;
	}
	togglePan() {
		this.panMode = !this.panMode;
	}
	isPlacedByExpression(e) {
		let t = ws(e, this.primitives);
		return t.position.length > 0 || t.handles.length > 0;
	}
	remeasure(e, t, n) {
		return !n || e?.kind !== "primitive" || t.kind !== "primitive" ? n : Me(e.primitive, t.primitive, n);
	}
	clampedPointAt(e, t) {
		let n = this.canvas;
		if (!n) return;
		let r = n.getBoundingClientRect(), { width: i, height: a } = this.dashboard.display, o = (e - r.left) / r.width * i, s = (t - r.top) / r.height * a;
		return {
			x: Math.min(i, Math.max(0, o)),
			y: Math.min(a, Math.max(0, s))
		};
	}
	targetOf(e) {
		let t = Rt(this.dashboard.items, e.id, this.enteredGroupId || void 0);
		return D(this.dashboard.items, t) ?? e;
	}
	onItemPointerDown(e, t) {
		if (this.startsViewDrag(e)) return;
		e.stopPropagation(), e.preventDefault();
		let n = this.targetOf(t);
		if (zd(e)) {
			W(this, "item-select", {
				itemId: n.id,
				additive: !0
			});
			return;
		}
		let r = this.selectedItemIds.includes(n.id);
		r || W(this, "item-select", { itemId: n.id });
		let i = r && this.selectedItemIds.length > 1 ? this.selectedItemIds : [n.id];
		this.beginMove(e, n, i);
	}
	onHandlePointerDown(e, t, n) {
		if (this.startsViewDrag(e)) return;
		e.stopPropagation(), e.preventDefault(), W(this, "item-select", { itemId: t.id });
		let r = ws(t, this.primitives);
		t.locked || r.handles.includes(n) || this.beginResize(e, t, n);
	}
	beginMove(e, t, n) {
		let r = ws(t, this.primitives);
		if (t.locked || r.position.length > 0) return;
		this.stopGesture?.();
		let i = structuredClone(this.dashboard), a = this.watchEscape(i, () => {
			this.dropContainerId = "", this.guides = [], this.spacing = [];
<<<<<<< HEAD
		}), o = {}, s = Wm(this.dashboard, n, this.measure), c = Jm(this.dashboard, n, t.id, this.measure), l = {
			clientX: e.clientX,
			clientY: e.clientY
		}, u = rh({
			origin: e,
			threshold: bh,
=======
		}), o = {}, s = zm(this.dashboard, n, this.measure), c = Um(this.dashboard, n, t.id, this.measure), l = {
			clientX: e.clientX,
			clientY: e.clientY
		}, u = Qm({
			origin: e,
			threshold: hh,
>>>>>>> origin/studio_v2
			onMove: (r) => {
				l = {
					clientX: r.clientX,
					clientY: r.clientY
				};
<<<<<<< HEAD
				let { dx: i, dy: a } = this.displayDelta(e, r), u = this.snapEnabled && !r.ctrlKey && !r.metaKey, d = Xm(s, t.id, i, a, this.dashboard, u, c, o);
				this.guides = u && c ? Zm(s, d, c) : [], this.spacing = u && c ? Qm(s, d, c) : [], W(this, "items-transform", { items: d }), this.updateDropContainer(l, n);
=======
				let { dx: i, dy: a } = this.displayDelta(e, r), u = this.snapEnabled && !r.ctrlKey && !r.metaKey, d = Gm(s, t.id, i, a, this.dashboard, u, c, o);
				this.guides = u && c ? Km(s, d, c) : [], this.spacing = u && c ? qm(s, d, c) : [], U(this, "items-transform", { items: d }), this.updateDropContainer(l, n);
>>>>>>> origin/studio_v2
			},
			onEnd: (e, r) => {
				if (a(), this.dropContainerId = "", this.guides = [], this.spacing = [], !r) return;
				let o = this.clampedPointAt(l.clientX, l.clientY), s = n.length === 1 && o ? {
					itemId: t.id,
					x: o.x,
					y: o.y
				} : void 0;
				W(this, "item-transform-end", {
					before: i,
					drop: s
				});
			},
			onCancel: () => {
				a(), this.dropContainerId = "", this.guides = [], this.spacing = [];
			}
		});
		this.stopGesture = () => {
			u(), a();
		};
	}
	watchEscape(e, t) {
		let n = (n) => {
			n.key === "Escape" && (n.preventDefault(), this.stopGesture?.(), t(), W(this, "gesture-cancel", { before: e }));
		};
		return window.addEventListener("keydown", n, !0), () => window.removeEventListener("keydown", n, !0);
	}
	beginResize(e, t, n) {
		this.stopGesture?.();
		let r = structuredClone(this.dashboard), i = this.watchEscape(r, () => {
			this.resizing = void 0, this.guides = [];
		}), a = structuredClone(t), o = E(this.dashboard.items, t.id), s = this.measure(t);
		this.resizing = {
			original: a,
			measured: s
		};
<<<<<<< HEAD
		let c = Jm(this.dashboard, [t.id], t.id, this.measure), l = t.kind === "widget" ? this.widgets.find((e) => e.id === t.widget.type)?.layout.minSize : void 0, u = rh({
			origin: e,
			threshold: bh,
			onMove: (t) => {
				let r = this.snapEnabled && !t.altKey && !t.ctrlKey && !t.metaKey, i = qm(a, n, t.shiftKey, this.displayDelta(e, t), this.dashboard, {
=======
		let c = Um(this.dashboard, [t.id], t.id, this.measure), l = t.kind === "widget" ? this.widgets.find((e) => e.id === t.widget.type)?.layout.minSize : void 0, u = Qm({
			origin: e,
			threshold: hh,
			onMove: (t) => {
				let r = this.snapEnabled && !t.altKey && !t.ctrlKey && !t.metaKey, i = Hm(a, n, t.shiftKey, this.displayDelta(e, t), this.dashboard, {
>>>>>>> origin/studio_v2
					snapEnabled: r,
					minSize: l,
					measured: s,
					definitions: this.primitives,
					offset: o?.offset
				}, c);
				this.guides = i.guides, W(this, "items-transform", { items: [i.item] });
			},
			onEnd: (e, t) => {
				i(), this.resizing = void 0, this.guides = [], t && W(this, "item-transform-end", { before: r });
			},
			onCancel: () => {
				i(), this.resizing = void 0, this.guides = [];
			}
		});
		this.stopGesture = () => {
			u(), i();
		};
	}
	onRotateHandlePointerDown(e, t) {
		if (this.startsViewDrag(e)) return;
		e.stopPropagation(), e.preventDefault(), W(this, "item-select", { itemId: t.id });
		let n = this.measure(t);
		if (t.locked || !n) return;
		let r = this.screenPositionOf(this.pivotFor(t, n));
		this.beginRotate(e, t, r);
	}
	screenPositionOf(e) {
		let t = this.canvas?.getBoundingClientRect();
		if (!t) return e;
		let { width: n, height: r } = this.dashboard.display;
		return {
			x: t.left + e.x / n * t.width,
			y: t.top + e.y / r * t.height
		};
	}
	beginRotate(e, t, n) {
		this.stopGesture?.();
		let r = structuredClone(this.dashboard), i = this.watchEscape(r, () => void 0), a = {
			x: e.clientX,
			y: e.clientY
<<<<<<< HEAD
		}, o = cs(t), s = rh({
			origin: e,
			threshold: bh,
=======
		}, o = cs(t), s = Qm({
			origin: e,
			threshold: hh,
>>>>>>> origin/studio_v2
			onMove: (e) => {
				let r = {
					x: e.clientX,
					y: e.clientY
				}, i = ms(o, n, a, r, e.shiftKey);
				W(this, "items-transform", { items: [gs(t, i)] });
			},
			onEnd: (e, t) => {
				i(), t && W(this, "item-transform-end", { before: r });
			},
			onCancel: i
		});
		this.stopGesture = () => {
			s(), i();
		};
	}
	displayDelta(e, t) {
		let n = this.canvas;
		if (!n) return {
			dx: 0,
			dy: 0
		};
		let r = n.getBoundingClientRect(), { width: i, height: a } = this.dashboard.display;
		return {
			dx: Math.round((t.clientX - e.clientX) / r.width * i),
			dy: Math.round((t.clientY - e.clientY) / r.height * a)
		};
	}
	updateDropContainer(e, t) {
		let n = this.clampedPointAt(e.clientX, e.clientY);
		if (!n || t.length !== 1) {
			this.dropContainerId = "";
			return;
		}
		let r = Ht(this.dashboard.items, n.x, n.y, t, this.enteredGroupId || void 0), i = E(this.dashboard.items, t[0] ?? "")?.parent;
		this.dropContainerId = r && r.id !== i?.id ? r.id : "";
	}
	onCanvasPointerDown(e) {
		if (this.startsViewDrag(e, !0) || this.isBasic) return;
		let t = this.clampedPointAt(e.clientX, e.clientY);
		if (!t) return;
		let n = e.shiftKey, r = n ? this.selectedItemIds : [];
<<<<<<< HEAD
		this.stopGesture?.(), this.stopGesture = rh({
			origin: e,
			threshold: bh,
			onMove: (e) => {
				let n = this.clampedPointAt(e.clientX, e.clientY);
				if (!n) return;
				let i = nh(t, n);
				this.marquee = i;
				let a = th(this.dashboard, i, this.enteredGroupId || void 0, this.measure);
				W(this, "selection-change", { itemIds: [.../* @__PURE__ */ new Set([...r, ...a])] });
=======
		this.stopGesture?.(), this.stopGesture = Qm({
			origin: e,
			threshold: hh,
			onMove: (e) => {
				let n = this.clampedPointAt(e.clientX, e.clientY);
				if (!n) return;
				let i = Zm(t, n);
				this.marquee = i;
				let a = Xm(this.dashboard, i, this.enteredGroupId || void 0, this.measure);
				U(this, "selection-change", { itemIds: [.../* @__PURE__ */ new Set([...r, ...a])] });
>>>>>>> origin/studio_v2
			},
			onEnd: (e, t) => {
				this.marquee = void 0, !t && !n && this.deselect();
			},
			onCancel: () => {
				this.marquee = void 0;
			}
		});
	}
	onItemContextMenu(e, t) {
		e.preventDefault(), e.stopPropagation(), W(this, "context-menu", {
			source: "canvas",
			itemId: this.targetOf(t).id,
			clientX: e.clientX,
			clientY: e.clientY
		});
	}
	onCanvasContextMenu(e) {
		e.preventDefault(), !this.isBasic && W(this, "context-menu", {
			source: "empty",
			clientX: e.clientX,
			clientY: e.clientY,
			point: this.clampedPointAt(e.clientX, e.clientY)
		});
	}
	onItemDoubleClick(e, t) {
		e.stopPropagation();
		let n = this.targetOf(t);
		T(n) && n.grouped && W(this, "group-enter", { groupId: n.id });
	}
	runCommand(e) {
		W(this, "command", { id: e });
	}
	toggleSnap() {
		W(this, "snap-toggle");
	}
	deselect() {
		W(this, "item-select", { itemId: "" });
	}
	onStageDragOver(e) {
		this.acceptingDrop && e.preventDefault();
	}
	onStageDrop(e) {
		e.preventDefault();
	}
	onZoomChange(e) {
		e.stopPropagation(), this.setViewport(As(this.viewport, e.detail.zoom));
	}
	onZoomReset(e) {
		e.stopPropagation(), this.resetView();
	}
	onZoomStep(e) {
		e.stopPropagation(), this.setViewport(Ms(this.viewport, e.detail.direction));
	}
	onZoomFit(e) {
		e.stopPropagation(), this.toggleFitView();
	}
	resizeHandleLabel(e, t) {
		return i.canvas.resizeHandle(e.name, i.canvas.sides[t]);
	}
	renderBadges(e) {
		return I`
      ${e.hidden ? I`
              <span class="hidden-label">${i.canvas.hidden}</span>
            ` : L}
      ${e.locked ? I`
              <ha-icon class="lock-badge" icon="mdi:lock"></ha-icon>
            ` : this.renderExpressionLock(e)}
    `;
	}
	renderExpressionLock(e) {
		let { position: t, scalingBlockedBy: n } = ws(e, this.primitives), r = this.lockReason(t, n);
		return r ? I`
      <ha-icon
        class="lock-badge expression-lock"
        icon="mdi:function-variant"
        title=${r}
        aria-label=${r}
      ></ha-icon>
    ` : L;
	}
	lockReason(e, t) {
		return e.length > 0 ? i.expression.positionLocked(e.join(", ")) : t.length > 0 ? i.expression.scalingLocked(t.join(", ")) : "";
	}
	renderSelectionSize(e, t = 0) {
		let n = Math.round(e.width), r = Math.round(e.height), a = t === 0 ? "" : ` · ${t}°`;
		return I`
      <output class="selection-size" aria-live="off">
        ${i.common.size(n, r)}${a}
      </output>
    `;
	}
	renderHandles(e) {
		if (cs(e) !== 0 || e.kind === "primitive" && !He(e.primitive) || e.kind === "primitive" && e.primitive.type === "line") return [];
		let t = ws(e, this.primitives).handles;
		return S.filter((e) => !t.includes(e)).map((t) => I`
        <button
          data-resize-handle=${t}
          class=${`resize-handle resize-${t}`}
          tabindex="-1"
          aria-label=${this.resizeHandleLabel(e, t)}
          @pointerdown=${(n) => this.onHandlePointerDown(n, e, t)}
        ></button>
      `);
	}
	isTurnableByHand(e) {
		return e.kind === "primitive" && ss(e.primitive) && e.expressions?.rotation === void 0;
	}
	renderRotateHandle(e) {
		return this.isTurnableByHand(e) ? I`
      <button
        data-rotate-handle
        class="rotate-handle"
        tabindex="-1"
        aria-label=${i.canvas.rotateHandle(e.name)}
        title=${i.canvas.rotateHandle(e.name)}
        @pointerdown=${(t) => this.onRotateHandlePointerDown(t, e)}
      ></button>
    ` : L;
	}
	pivotFor(e, t) {
		let n = this.preview?.itemPivots?.[e.id], r = this.preview?.itemBounds[e.id];
		return us(t, n && r ? {
			pivot: n,
			box: r
		} : void 0);
	}
	turnStyle(e, t) {
		let n = cs(e);
		if (n === 0) return {};
		let r = ds(t, this.pivotFor(e, t));
		return {
			transform: `rotate(${n}deg)`,
			"transform-origin": `${r.x}% ${r.y}%`,
			"--turn": `${n}deg`
		};
	}
	pointPosition(e, t, n) {
		let r = (e[0] + t.x - n.x + .5) / Math.max(n.width, 1) * 100, i = (e[1] + t.y - n.y + .5) / Math.max(n.height, 1) * 100;
		return {
			left: `${r}%`,
			top: `${i}%`
		};
	}
	renderPointHandles(e, t, n) {
		if (e.kind !== "primitive" || cs(e) !== 0) return [];
<<<<<<< HEAD
		let r = mh(e.primitive);
=======
		let r = lh(e.primitive);
>>>>>>> origin/studio_v2
		return !r || ws(e, this.primitives).position.length > 0 ? [] : [...r.map((r, a) => I`
        <button
          data-point-handle=${a}
          class="point-handle"
          tabindex="-1"
          aria-label=${i.canvas.pointHandle(e.name, a + 1)}
          style=${H(this.pointPosition(r, t, n))}
          @pointerdown=${(t) => this.onPointHandlePointerDown(t, e, a)}
          @dblclick=${(t) => this.onPointHandleDoubleClick(t, e, a)}
        ></button>
      `), ...this.renderEdgeAdders(e, r, t, n)];
	}
	renderEdgeAdders(e, t, n, r) {
<<<<<<< HEAD
		return e.primitive.type !== "polygon" || !oh(t) ? [] : t.map((a, o) => I`
=======
		return e.primitive.type !== "polygon" || !th(t) ? [] : t.map((a, o) => I`
>>>>>>> origin/studio_v2
        <button
          data-edge-add=${o}
          class="edge-add"
          tabindex="-1"
          aria-label=${i.canvas.addPoint(e.name, o + 1)}
<<<<<<< HEAD
          style=${H(this.pointPosition(ph(a, t[(o + 1) % t.length]), n, r))}
=======
          style=${H(this.pointPosition(ch(a, t[(o + 1) % t.length]), n, r))}
>>>>>>> origin/studio_v2
          @pointerdown=${this.stopHandlePress}
          @click=${() => this.addPointAfter(e, t, o)}
        ></button>
      `);
	}
	stopHandlePress(e) {
		this.startsViewDrag(e) || (e.stopPropagation(), e.preventDefault());
	}
	changePoints(e, t) {
		W(this, "item-select", { itemId: e.id }), W(this, "primitive-field-change", {
			key: "points",
			value: t
		});
	}
	addPointAfter(e, t, n) {
		let r = t[(n + 1) % t.length];
<<<<<<< HEAD
		this.changePoints(e, fh(t, n, ph(t[n], r)));
	}
	onPointHandleDoubleClick(e, t, n) {
		if (e.stopPropagation(), t.kind !== "primitive" || t.locked) return;
		let r = mh(t.primitive);
		!r || t.primitive.type !== "polygon" || this.changePoints(t, lh(r, n));
=======
		this.changePoints(e, sh(t, n, ch(t[n], r)));
	}
	onPointHandleDoubleClick(e, t, n) {
		if (e.stopPropagation(), t.kind !== "primitive" || t.locked) return;
		let r = lh(t.primitive);
		!r || t.primitive.type !== "polygon" || this.changePoints(t, ih(r, n));
>>>>>>> origin/studio_v2
	}
	onPointHandlePointerDown(e, t, n) {
		this.startsViewDrag(e) || (e.stopPropagation(), e.preventDefault(), W(this, "item-select", { itemId: t.id }), !(t.kind !== "primitive" || t.locked) && this.beginPointDrag(e, t, n));
	}
	beginPointDrag(e, t, n) {
<<<<<<< HEAD
		let r = mh(t.primitive);
=======
		let r = lh(t.primitive);
>>>>>>> origin/studio_v2
		if (!r) return;
		this.stopGesture?.();
		let i = structuredClone(this.dashboard), a = this.watchEscape(i, () => void 0), o = E(this.dashboard.items, t.id)?.offset ?? {
			x: 0,
			y: 0
<<<<<<< HEAD
		}, { width: s, height: c } = this.dashboard.display, l = rh({
			origin: e,
			threshold: bh,
			onMove: (i) => {
				let { dx: a, dy: l } = this.displayDelta(e, i), u = this.snapEnabled && !i.ctrlKey && !i.metaKey, d = (e, t, n) => b(ht(e + t, this.dashboard, u) - t, -n, 2 * n), f = [d(r[n][0] + a, o.x, s), d(r[n][1] + l, o.y, c)], p = {
					...t,
					primitive: hh(t.primitive, dh(r, n, f))
=======
		}, { width: s, height: c } = this.dashboard.display, l = Qm({
			origin: e,
			threshold: hh,
			onMove: (i) => {
				let { dx: a, dy: l } = this.displayDelta(e, i), u = this.snapEnabled && !i.ctrlKey && !i.metaKey, d = (e, t, n) => b(ht(e + t, this.dashboard, u) - t, -n, 2 * n), f = [d(r[n][0] + a, o.x, s), d(r[n][1] + l, o.y, c)], p = {
					...t,
					primitive: uh(t.primitive, oh(r, n, f))
>>>>>>> origin/studio_v2
				};
				W(this, "items-transform", { items: [p] });
			},
			onEnd: (e, t) => {
				a(), t && W(this, "item-transform-end", { before: i });
			},
			onCancel: a
		});
		this.stopGesture = () => {
			l(), a();
		};
	}
	showsHandles(e, t) {
		return !(!t || e.locked || this.selectedItemIds.length !== 1);
	}
	showsGroupHint(e, t) {
		return t && this.selectedItemIds.length === 1 && T(e) && e.grouped && this.enteredGroupId !== e.id;
	}
	renderGroupHint() {
		return I`
      <span class="group-hint">${i.canvas.enterGroupHint}</span>
    `;
	}
	itemClasses(e) {
		let { item: t } = e, n = this.selectedItemIds.includes(t.id), r = T(t) && this.selectedItemIds.some((e) => e !== t.id && E(t.children, e) !== void 0);
		return {
			selection: !0,
			selected: n,
			container: T(t),
			group: T(t) && t.grouped,
			entered: t.id === this.enteredGroupId,
			"holds-selection": r,
			"drop-target": t.id === this.dropContainerId,
			locked: t.locked,
			hidden: t.hidden,
			turned: cs(t) !== 0
		};
	}
	renderPlaced(e) {
<<<<<<< HEAD
		let { item: t } = e, n = Um(t, e.offset, this.measure(t)), r = this.selectedItemIds.includes(t.id), i = this.selectedItemIds.length === 1;
		return I`
      <div
        data-item-id=${t.id}
        class=${wm(this.itemClasses(e))}
        style=${H({
			...Sh(n, this.dashboard.display),
=======
		let { item: t } = e, n = Rm(t, e.offset, this.measure(t)), r = this.selectedItemIds.includes(t.id), i = this.selectedItemIds.length === 1;
		return I`
      <div
        data-item-id=${t.id}
        class=${ym(this.itemClasses(e))}
        style=${H({
			..._h(n, this.dashboard.display),
>>>>>>> origin/studio_v2
			...this.turnStyle(t, n)
		})}
        @pointerdown=${(e) => this.onItemPointerDown(e, t)}
        @dblclick=${(e) => this.onItemDoubleClick(e, t)}
        @contextmenu=${(e) => this.onItemContextMenu(e, t)}
      >
        ${this.renderBadges(t)}
        ${r && i ? this.renderSelectionSize(n, cs(t)) : L}
        ${this.showsGroupHint(t, r) ? this.renderGroupHint() : L}
        ${this.showsHandles(t, r) ? this.renderHandles(t) : L}
        ${this.showsHandles(t, r) ? this.renderRotateHandle(t) : L}
        ${this.showsHandles(t, r) ? this.renderPointHandles(t, e.offset, n) : L}
      </div>
    `;
	}
	renderSelectionBox() {
		if (this.selectedItemIds.length < 2) return L;
<<<<<<< HEAD
		let e = eh(this.dashboard, this.selectedItemIds, this.measure);
		return e ? I`
      <div
        class="multi-selection"
        style=${H(Sh(e, this.dashboard.display))}
=======
		let e = Ym(this.dashboard, this.selectedItemIds, this.measure);
		return e ? I`
      <div
        class="multi-selection"
        style=${H(_h(e, this.dashboard.display))}
>>>>>>> origin/studio_v2
      >
        ${this.renderSelectionSize(e)}
      </div>
    ` : L;
	}
	renderSpacing(e) {
		let { width: t, height: n } = this.dashboard.display, r = e.axis === "x", i = r ? {
			left: `${e.from / t * 100}%`,
			width: `${(e.to - e.from) / t * 100}%`,
			top: `${e.across / n * 100}%`
		} : {
			top: `${e.from / n * 100}%`,
			height: `${(e.to - e.from) / n * 100}%`,
			left: `${e.across / t * 100}%`
		};
		return I`
      <div
        class="spacing ${r ? "horizontal" : "vertical"}"
        style=${H(i)}
      >
        <span>${Math.round(e.to - e.from)}</span>
      </div>
    `;
	}
	renderGuide(e) {
		let { width: t, height: n } = this.dashboard.display, r = e.axis === "x", i = r ? {
			left: `${e.position / t * 100}%`,
			top: `${e.from / n * 100}%`,
			height: `${(e.to - e.from) / n * 100}%`
		} : {
			top: `${e.position / n * 100}%`,
			left: `${e.from / t * 100}%`,
			width: `${(e.to - e.from) / t * 100}%`
		};
		return I`
      <div
        class="guide ${r ? "vertical" : "horizontal"}"
        style=${H(i)}
      ></div>
    `;
	}
	renderMarquee() {
		return this.marquee ? I`
      <div
        class="marquee"
<<<<<<< HEAD
        style=${H(Sh(this.marquee, this.dashboard.display))}
=======
        style=${H(_h(this.marquee, this.dashboard.display))}
>>>>>>> origin/studio_v2
      ></div>
    ` : L;
	}
	renderCommandButton(e, t) {
		let n = zu(Nu(e), t, Rd());
		return I`
      <button
        aria-label=${n.label}
        title=${n.title}
        ?disabled=${!n.enabled}
        @click=${() => this.runCommand(e)}
      >
        <ha-icon icon=${n.icon}></ha-icon>
      </button>
    `;
	}
	get historyContext() {
		return {
			canUndo: this.canUndo,
			canRedo: this.canRedo
		};
	}
	get arrangeContext() {
		return {
			canUndo: !1,
			canRedo: !1,
			targets: this.selectedItemIds.flatMap((e) => D(this.dashboard.items, e) ?? []),
			alignTo: this.alignTo
		};
	}
	renderAlignTargetButton(e, t, n) {
		return I`
      <button
        aria-label=${n}
        title=${n}
        aria-pressed=${this.alignTo === e}
        @click=${() => W(this, "align-target-change", { target: e })}
      >
        <ha-icon icon=${t}></ha-icon>
      </button>
    `;
	}
	renderArrangeGroup(e) {
		let t = this.arrangeContext;
		return I`
      ${e.map((e) => this.renderCommandButton(e, t))}
    `;
	}
	renderArrangeBar() {
		return I`
      <div
        class="arrange-bar"
        role="toolbar"
        aria-label=${i.canvas.arrangeLabel}
      >
<<<<<<< HEAD
        ${this.renderArrangeGroup(Ch)}
        <span class="separator"></span>
        ${this.renderArrangeGroup(wh)}
=======
        ${this.renderArrangeGroup(vh)}
        <span class="separator"></span>
        ${this.renderArrangeGroup(yh)}
>>>>>>> origin/studio_v2
        <span class="separator"></span>
        ${this.renderAlignTargetButton("selection", "mdi:selection", i.canvas.alignToSelection)}
        ${this.renderAlignTargetButton("parent", "mdi:crop-free", i.canvas.alignToParent)}
        <span class="separator"></span>
<<<<<<< HEAD
        ${this.renderArrangeGroup(Th)}
=======
        ${this.renderArrangeGroup(bh)}
>>>>>>> origin/studio_v2
      </div>
    `;
	}
	renderPanToggle() {
		return I`
      <button
<<<<<<< HEAD
        class=${wm({
=======
        class=${ym({
>>>>>>> origin/studio_v2
			"tool-toggle": !0,
			active: this.panMode
		})}
        aria-pressed=${this.panMode}
        title=${i.canvas.panTitle}
        @click=${this.togglePan}
      >
        <ha-icon icon="mdi:pan"></ha-icon>
        <span>${i.canvas.pan}</span>
      </button>
    `;
	}
	renderGridToggle() {
		return I`
      <button
<<<<<<< HEAD
        class=${wm({
=======
        class=${ym({
>>>>>>> origin/studio_v2
			"tool-toggle": !0,
			active: this.gridVisible
		})}
        aria-pressed=${this.gridVisible}
        title=${i.canvas.gridTitle}
        @click=${this.toggleGrid}
      >
        <ha-icon icon="mdi:grid"></ha-icon>
        <span>${i.canvas.grid}</span>
      </button>
    `;
	}
	renderSnapToggle() {
		return I`
      <button
<<<<<<< HEAD
        class=${wm({
=======
        class=${ym({
>>>>>>> origin/studio_v2
			"tool-toggle": !0,
			active: this.snapEnabled
		})}
        aria-pressed=${this.snapEnabled}
        @click=${this.toggleSnap}
      >
        <ha-icon icon="mdi:magnet"></ha-icon>
        <span>${i.canvas.snap(this.dashboard.display.snapSize)}</span>
      </button>
    `;
	}
	renderHistoryControls() {
		return I`
      <div class="history-controls">
        ${this.renderCommandButton("undo", this.historyContext)}
        ${this.renderCommandButton("redo", this.historyContext)}
      </div>
    `;
	}
	renderZoomReadout() {
		return I`
      <span class="zoom-readout">${Math.round(this.viewport.zoom * 100)}%</span>
    `;
	}
	renderToolbar() {
		let e = this.dashboard, { width: t, height: n, padding: r } = e.display;
		return I`
      <div class="workspace-meta">
        <span>${i.common.sizeInPixels(t, n)}</span>
        <span>${i.canvas.layers(Ot(e.items))}</span>
        <span>${i.canvas.padding(r)}</span>
        ${this.renderHistoryControls()} ${this.renderPanToggle()}
        ${this.renderGridToggle()} ${this.renderSnapToggle()}
        ${this.renderZoomReadout()}
      </div>
    `;
	}
	renderBasicToolbar() {
		let { width: e, height: t, padding: n } = this.dashboard.display;
		return I`
      <div class="workspace-meta">
        <span>${i.common.sizeInPixels(e, t)}</span>
        <span>${i.canvas.padding(n)}</span>
        ${this.renderHistoryControls()} ${this.renderPanToggle()}
        ${this.renderZoomReadout()}
      </div>
    `;
	}
	renderPreview() {
		if (!this.preview) return I`
        <div class="canvas-placeholder">${i.canvas.rendering}</div>
      `;
		let e = this.preview.margin ?? 0;
		return I`
      <img
        draggable="false"
        src=${this.preview.imageUrl}
        alt=${i.canvas.previewAlt}
        style=${H(this.pictureBox(e))}
      />
      ${this.renderClipFrame(e)}
    `;
	}
	pictureBox(e) {
		return {
			left: `${-e}px`,
			top: `${-e}px`,
			width: `calc(100% + ${2 * e}px)`,
			height: `calc(100% + ${2 * e}px)`
		};
	}
	renderClipFrame(e) {
		return e === 0 ? L : I`
      <div class="clip-frame" aria-hidden="true"></div>
    `;
	}
	renderRegions() {
		return I`
      <ods-region-layer
        .dashboard=${this.dashboard}
        .frames=${this.layoutFrames}
        .step=${this.basicStep}
        .selectedRegionId=${this.selectedRegionId}
      ></ods-region-layer>
    `;
	}
	renderItems() {
		let e = this.dashboard, t = H({
<<<<<<< HEAD
			...Sh(mt(e), e.display),
=======
			..._h(mt(e), e.display),
>>>>>>> origin/studio_v2
			"--snap-size": `${e.display.snapSize * this.viewport.zoom}px`
		});
		return I`
      <div
        class="working-area ${this.gridVisible ? "" : "no-grid"}"
        aria-hidden="true"
        style=${t}
      ></div>
      ${Bt(e.items).map((e) => this.renderPlaced(e))}
      ${this.renderSelectionBox()} ${this.renderMarquee()}
      ${this.guides.map((e) => this.renderGuide(e))}
      ${this.spacing.map((e) => this.renderSpacing(e))}
    `;
	}
	renderStage() {
		let { width: e, height: t } = this.dashboard.display, { zoom: n, panX: r, panY: i } = this.viewport, a = H({ transform: `translate(${r}px, ${i}px) scale(${n})` }), o = H({
			width: `${e}px`,
			height: `${t}px`,
			"--ui": String(1 / n)
		});
		return I`
      <section
<<<<<<< HEAD
        class=${wm({
=======
        class=${ym({
>>>>>>> origin/studio_v2
			"canvas-stage": !0,
			"view-drag": this.spaceHeld,
			"accepting-drop": this.acceptingDrop
		})}
        @wheel=${this.onWheel}
        @pointerdown=${this.onStagePointerDown}
        @dragover=${this.onStageDragOver}
        @drop=${this.onStageDrop}
      >
        <div class="canvas-viewport" style=${a}>
          <div
            class="canvas"
            style=${o}
            @pointerdown=${this.onCanvasPointerDown}
            @contextmenu=${this.onCanvasContextMenu}
          >
            ${this.renderPreview()}
            ${this.isBasic ? this.renderRegions() : this.renderItems()}
          </div>
        </div>
        <ods-zoom-bar
          .zoom=${n}
          @zoom-change=${this.onZoomChange}
          @zoom-step=${this.onZoomStep}
          @zoom-reset=${this.onZoomReset}
          @zoom-fit=${this.onZoomFit}
        ></ods-zoom-bar>
      </section>
    `;
	}
	render() {
		return I`
      <main class="workspace ${this.isBasic ? "basic" : ""}">
        ${this.isBasic ? this.renderBasicToolbar() : this.renderToolbar()}
        ${this.isBasic ? L : this.renderArrangeBar()}
        ${this.renderStage()}
      </main>
    `;
	}
};
J([B({ attribute: !1 })], Y.prototype, "dashboard", void 0), J([B({ attribute: !1 })], Y.prototype, "preview", void 0), J([B({ attribute: !1 })], Y.prototype, "widgets", void 0), J([B({ attribute: !1 })], Y.prototype, "primitives", void 0), J([B()], Y.prototype, "selectedItemId", void 0), J([B({ attribute: !1 })], Y.prototype, "selectedItemIds", void 0), J([B()], Y.prototype, "enteredGroupId", void 0), J([B({ type: Boolean })], Y.prototype, "snapEnabled", void 0), J([B()], Y.prototype, "alignTo", void 0), J([B({ type: Boolean })], Y.prototype, "acceptingDrop", void 0), J([B({ type: Boolean })], Y.prototype, "canUndo", void 0), J([B({ type: Boolean })], Y.prototype, "canRedo", void 0), J([B({ attribute: !1 })], Y.prototype, "layoutFrames", void 0), J([B()], Y.prototype, "basicStep", void 0), J([B()], Y.prototype, "selectedRegionId", void 0), J([B({ attribute: !1 })], Y.prototype, "focusSource", void 0), J([B({ attribute: !1 })], Y.prototype, "viewport", void 0), J([El(".canvas")], Y.prototype, "canvas", void 0), J([El(".canvas-stage")], Y.prototype, "stage", void 0), J([V()], Y.prototype, "dropContainerId", void 0), J([V()], Y.prototype, "marquee", void 0), J([V()], Y.prototype, "guides", void 0), J([V()], Y.prototype, "spacing", void 0), J([V()], Y.prototype, "panMode", void 0), J([V()], Y.prototype, "gridVisible", void 0), J([V()], Y.prototype, "spaceHeld", void 0), Y = J([z("ods-canvas")], Y);
//#endregion
//#region src/ods-code-view.ts
<<<<<<< HEAD
var Eh = {
	idle: "mdi:content-copy",
	copied: "mdi:check",
	failed: "mdi:alert-circle-outline"
}, Dh = 2200, Oh = class extends R {
=======
var xh = {
	idle: "mdi:content-copy",
	copied: "mdi:check",
	failed: "mdi:alert-circle-outline"
}, Sh = 2200, Ch = class extends R {
>>>>>>> origin/studio_v2
	constructor(...e) {
		super(...e), this.copyState = "idle";
	}
	static {
		this.styles = [
			G,
			K,
			F`
      :host {
        display: contents;
      }
      .code-workspace {
        flex: 1;
        min-height: 0;
        overflow: auto;
        padding: clamp(18px, 3vw, 36px);
        background: var(--primary-background-color, #f5f7f8);
      }
      .code-panel {
        width: min(1080px, 100%);
        min-height: 100%;
        display: flex;
        flex-direction: column;
        gap: 12px;
        margin-inline: auto;
        padding: clamp(16px, 2vw, 24px);
        border: 1px solid var(--studio-border);
        border-radius: 12px;
        background: var(--studio-surface);
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
      }
      .code-panel > header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 16px;
      }
      .code-panel h1 {
        margin: 4px 0 0;
        font-size: 20px;
      }
      .code-panel p {
        margin: 5px 0 0;
        color: var(--studio-muted);
        font-size: 12px;
      }
      .code-panel textarea {
        flex: 1;
        min-height: 420px;
        width: 100%;
        resize: none;
        padding: 15px;
        border: 1px solid var(--studio-border);
        border-radius: 9px;
        outline: 0;
        color: #d9e4ee;
        background: #121a24;
        font: 12px/1.55 var(--code-font-family, monospace);
        white-space: pre;
        tab-size: 2;
      }
      .code-panel textarea:focus {
        border-color: var(--studio-accent);
        box-shadow: 0 0 0 1px var(--studio-accent);
      }
      .copy-status {
        min-height: 16px;
        color: var(--studio-muted);
        font-size: 11px;
        text-align: end;
      }
      @media (max-width: 600px) {
        .code-workspace {
          padding: 10px;
        }
        .code-panel {
          padding: 13px;
        }
        .code-panel > header {
          align-items: stretch;
          flex-direction: column;
        }
      }
    `
		];
	}
	willUpdate(e) {
		e.has("preview") && (this.copyState = "idle");
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this.copyTimer && window.clearTimeout(this.copyTimer);
	}
	async copy() {
		if (this.preview?.yaml) {
			this.copyTimer && window.clearTimeout(this.copyTimer);
			try {
				await navigator.clipboard.writeText(this.preview.yaml), this.copyState = "copied";
			} catch {
				this.copyState = "failed";
			}
			this.copyTimer = window.setTimeout(() => {
				this.copyState = "idle";
<<<<<<< HEAD
			}, Dh);
=======
			}, Sh);
>>>>>>> origin/studio_v2
		}
	}
	render() {
		return I`
      <main class="code-workspace">
        <section class="code-panel" aria-labelledby="generated-code-title">
          <header>
            <div>
              <span class="eyebrow">${i.code.eyebrow}</span>
              <h1 id="generated-code-title">${i.code.title}</h1>
              <p>${i.code.description}</p>
            </div>
            <ha-button
              appearance="plain"
              aria-label=${i.code.copyLabel}
              .disabled=${!this.preview?.yaml}
              @click=${this.copy}
            >
              <ha-icon
                slot="start"
<<<<<<< HEAD
                .icon=${Eh[this.copyState]}
=======
                .icon=${xh[this.copyState]}
>>>>>>> origin/studio_v2
              ></ha-icon>
              ${i.code.copy[this.copyState]}
            </ha-button>
          </header>
          ${this.preview?.warnings.map((e) => I`
                <ha-alert alert-type="warning">${e}</ha-alert>
              `) ?? L}
          <textarea
            aria-label=${i.code.yaml}
            readonly
            spellcheck="false"
            dir="ltr"
            .value=${this.preview?.yaml ?? ""}
          ></textarea>
          <output class="copy-status" aria-live="polite">
            ${i.code.status[this.copyState]}
          </output>
        </section>
      </main>
    `;
	}
};
<<<<<<< HEAD
J([B({ attribute: !1 })], Oh.prototype, "preview", void 0), J([V()], Oh.prototype, "copyState", void 0), Oh = J([z("ods-code-view")], Oh);
//#endregion
//#region src/modal-dialog.ts
var kh = F`
=======
q([B({ attribute: !1 })], Ch.prototype, "preview", void 0), q([V()], Ch.prototype, "copyState", void 0), Ch = q([z("ods-code-view")], Ch);
//#endregion
//#region src/modal-dialog.ts
var wh = F`
>>>>>>> origin/studio_v2
  .scrim {
    position: fixed;
    inset: 0;
    display: grid;
    place-items: center;
    width: 100%;
    max-width: none;
    height: 100%;
    max-height: none;
    margin: 0;
    padding: 20px;
    border: 0;
    outline: none;
    background: rgba(8, 15, 24, 0.62);
    color: inherit;
    backdrop-filter: blur(3px);
  }
  .scrim::backdrop {
    display: none;
  }
<<<<<<< HEAD
`, Ah = F`
=======
`, Th = F`
>>>>>>> origin/studio_v2
  :host {
    display: contents;
  }
  .dialog {
    max-height: calc(100vh - 40px);
    overflow: auto;
    border-radius: 14px;
    background: var(--studio-surface);
    box-shadow: 0 24px 80px rgba(0, 0, 0, 0.35);
  }
  .dialog > header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 18px 20px 8px;
  }
  .dialog h2 {
    margin: 3px 0 0;
    font-size: 21px;
  }
  .dialog footer {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 8px;
    padding: 14px 20px;
    border-top: 1px solid var(--studio-border);
  }
<<<<<<< HEAD
`, jh = class {
=======
`, Eh = class {
>>>>>>> origin/studio_v2
	constructor(e, t) {
		this.onNativeCancel = (e) => {
			e.target === this.dialog && (e.preventDefault(), this.onCancel());
		}, this.onClick = (e) => {
			e.target === this.dialog && this.onCancel();
		}, this.onWindowKeyDown = (e) => {
			this.dialog !== void 0 && e.composedPath().includes(this.dialog) || e.stopPropagation();
		}, this.onKeyDown = (e) => {
			e.stopPropagation();
		}, this.host = e, this.onCancel = t, e.addController(this);
	}
	hostConnected() {
		this.focusedBefore = Hd(), window.addEventListener("keydown", this.onWindowKeyDown, !0);
	}
	hostUpdated() {
		this.dialog || (this.dialog = this.host.renderRoot.querySelector("dialog") ?? void 0, this.dialog?.addEventListener("cancel", this.onNativeCancel), this.dialog?.addEventListener("click", this.onClick), this.dialog?.addEventListener("keydown", this.onKeyDown)), !(!this.dialog || this.dialog.open) && (this.dialog.showModal(), this.focus());
	}
	focus() {
		this.dialog?.focus();
	}
	hostDisconnected() {
		window.removeEventListener("keydown", this.onWindowKeyDown, !0), this.focusedBefore?.focus({ preventScroll: !0 });
	}
<<<<<<< HEAD
}, Mh = class extends R {
	constructor(...e) {
		super(...e), this.eyebrow = "", this.heading = "", this.body = "", this.confirmLabel = "", this.modal = new jh(this, () => this.cancel());
=======
}, Dh = class extends R {
	constructor(...e) {
		super(...e), this.eyebrow = "", this.heading = "", this.body = "", this.confirmLabel = "", this.names = [], this.modal = new Eh(this, () => this.cancel());
>>>>>>> origin/studio_v2
	}
	static {
		this.styles = [
			G,
<<<<<<< HEAD
			K,
			kh,
			Ah,
=======
			wh,
			Th,
>>>>>>> origin/studio_v2
			F`
      .dialog {
        display: flex;
        flex-direction: column;
        width: min(430px, 100%);
        overflow: hidden;
      }
      .dialog > header {
        padding-bottom: 12px;
      }
      /* Only the text scrolls, so the title and the buttons are always there. */
      .content {
        min-height: 0;
        overflow: auto;
      }
      .content > p {
        margin: 0;
        padding: 4px 20px 18px;
        color: var(--studio-muted);
        font-size: 13px;
        line-height: 1.5;
      }
      .names {
        display: grid;
        gap: 6px;
        margin: 0;
        padding: 0 20px 18px 38px;
        font-size: 13px;
        line-height: 1.4;
        overflow-wrap: anywhere;
      }
    `
		];
	}
	cancel() {
		W(this, "confirm-cancel");
	}
	accept() {
		W(this, "confirm-accept");
	}
	renderNames() {
		return this.names.length === 0 ? L : I`
      <ul class="names">
        ${this.names.map((e) => I`
            <li>${e}</li>
          `)}
      </ul>
    `;
	}
	render() {
		return I`
      <dialog
        class="scrim"
        tabindex="-1"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-content"
      >
        <section class="dialog">
          <header>
            <div>
              <span class="eyebrow">${this.eyebrow}</span>
              <h2 id="confirm-title">${this.heading}</h2>
            </div>
            <button
              class="icon-button"
              aria-label=${i.common.close}
              @click=${this.cancel}
            >
              <ha-icon icon="mdi:close"></ha-icon>
            </button>
          </header>
          <div id="confirm-content" class="content">
            <p>${this.body}</p>
            ${this.renderNames()}
          </div>
          <footer>
            <ha-button appearance="plain" @click=${this.cancel}>
              ${i.common.cancel}
            </ha-button>
            <ha-button
              variant="danger"
              appearance="filled"
              @click=${this.accept}
            >
              ${this.confirmLabel}
            </ha-button>
          </footer>
        </section>
      </dialog>
    `;
	}
};
<<<<<<< HEAD
J([B()], Mh.prototype, "eyebrow", void 0), J([B()], Mh.prototype, "heading", void 0), J([B()], Mh.prototype, "body", void 0), J([B()], Mh.prototype, "confirmLabel", void 0), Mh = J([z("ods-confirm-dialog")], Mh);
//#endregion
//#region src/ods-conflict-dialog.ts
var Nh = () => ({
=======
q([B()], Dh.prototype, "eyebrow", void 0), q([B()], Dh.prototype, "heading", void 0), q([B()], Dh.prototype, "body", void 0), q([B()], Dh.prototype, "confirmLabel", void 0), q([B({ attribute: !1 })], Dh.prototype, "names", void 0), Dh = q([z("ods-confirm-dialog")], Dh);
//#endregion
//#region src/ods-conflict-dialog.ts
var Oh = () => ({
>>>>>>> origin/studio_v2
	id: "open",
	icon: "mdi:folder-open-outline",
	label: i.conflict.open,
	help: i.conflict.openHelp
<<<<<<< HEAD
}), Ph = (e) => ({
=======
}), kh = (e) => ({
>>>>>>> origin/studio_v2
	id: "copy",
	icon: "mdi:content-copy",
	label: i.conflict.copy,
	help: e
<<<<<<< HEAD
}), Fh = () => ({
=======
}), Ah = () => ({
>>>>>>> origin/studio_v2
	id: "overwrite",
	icon: "mdi:content-save-alert-outline",
	label: i.conflict.overwrite,
	help: i.conflict.overwriteHelp
<<<<<<< HEAD
}), Ih = class extends R {
	constructor(...e) {
		super(...e), this.language = "en", this.error = "", this.busy = !1, this.modal = new jh(this, () => this.cancel());
=======
}), jh = class extends R {
	constructor(...e) {
		super(...e), this.language = "en", this.error = "", this.busy = !1, this.modal = new Eh(this, () => this.cancel());
>>>>>>> origin/studio_v2
	}
	static {
		this.styles = [
			G,
<<<<<<< HEAD
			K,
			kh,
			Ah,
=======
			wh,
			Th,
>>>>>>> origin/studio_v2
			F`
      .dialog {
        width: min(480px, 100%);
      }
      .body {
        display: grid;
        gap: 12px;
        padding: 4px 20px 16px;
        font-size: 13px;
        line-height: 1.5;
      }
      .body p {
        margin: 0;
        color: var(--studio-muted);
        overflow-wrap: anywhere;
      }
      .choice {
        display: grid;
        grid-template-columns: 24px minmax(0, 1fr);
        align-items: center;
        gap: 12px;
        width: 100%;
        padding: 12px;
        border: 1px solid var(--studio-border);
        border-radius: 10px;
        background: var(--studio-surface);
        color: var(--studio-text);
        font: inherit;
        text-align: start;
        cursor: pointer;
      }
      .choice:hover,
      .choice:focus-visible {
        border-color: var(--studio-accent);
        background: var(--studio-accent-soft);
      }
      .choice.overwrite strong,
      .choice.overwrite ha-icon {
        color: var(--error-color, #db4437);
      }
      .choice[aria-disabled="true"] {
        opacity: 0.55;
        cursor: default;
      }
      .choice strong,
      .choice span {
        display: block;
      }
      .choice span span {
        color: var(--studio-muted);
        font-size: 12px;
      }
    `
		];
	}
	updated(e) {
		let t = e.get("conflict");
		t && t.kind !== this.conflict?.kind && this.modal.focus();
	}
	cancel() {
		this.busy || W(this, "conflict-cancel");
	}
	choose(e) {
		this.busy || W(this, "conflict-choose", { choice: e });
	}
	get choices() {
<<<<<<< HEAD
		if (this.conflict?.kind === "deleted") return [Ph(i.conflict.copyDeletedHelp)];
		let e = [Ph(i.conflict.copyHelp), Fh()];
		return this.conflict?.kind === "newer" ? [Nh(), ...e] : e;
=======
		if (this.conflict?.kind === "deleted") return [kh(i.conflict.copyDeletedHelp)];
		let e = [kh(i.conflict.copyHelp), Ah()];
		return this.conflict?.kind === "newer" ? [Oh(), ...e] : e;
>>>>>>> origin/studio_v2
	}
	get explanation() {
		let { conflict: e } = this;
		if (!e || e.kind === "deleted") return i.conflict.deletedBody;
		let t = Md(e.dashboard, this.language);
		return e.kind === "newer" ? i.conflict.newerBody(t) : i.conflict.brokenBody(t, e.dashboard.error);
	}
	renderChoice(e) {
		return I`
      <button
        type="button"
<<<<<<< HEAD
        class=${wm({
=======
        class=${ym({
>>>>>>> origin/studio_v2
			choice: !0,
			overwrite: e.id === "overwrite"
		})}
        aria-disabled=${this.busy}
        @click=${() => this.choose(e.id)}
      >
        <ha-icon icon=${e.icon}></ha-icon>
        <span>
          <strong>${e.label}</strong>
          <span>${e.help}</span>
        </span>
      </button>
    `;
	}
	renderError() {
		return this.error ? I`
      <ha-alert alert-type="error" role="alert">${this.error}</ha-alert>
    ` : L;
	}
	render() {
		let e = this.conflict?.kind === "deleted" ? i.conflict.deletedTitle : i.conflict.newerTitle;
		return I`
      <dialog
        class="scrim"
        tabindex="-1"
        aria-labelledby="conflict-title"
        aria-describedby="conflict-body"
      >
        <section class="dialog">
          <header>
            <div>
              <span class="eyebrow">${i.conflict.eyebrow}</span>
              <h2 id="conflict-title">${e}</h2>
            </div>
          </header>
          <div class="body">
            <p id="conflict-body">${this.explanation}</p>
            ${this.renderError()}
            ${this.choices.map((e) => this.renderChoice(e))}
          </div>
          <footer>
            <ha-button appearance="plain" @click=${this.cancel}>
              ${i.conflict.keepEditing}
            </ha-button>
          </footer>
        </section>
      </dialog>
    `;
	}
};
<<<<<<< HEAD
J([B({ attribute: !1 })], Ih.prototype, "conflict", void 0), J([B()], Ih.prototype, "language", void 0), J([B()], Ih.prototype, "error", void 0), J([B({ type: Boolean })], Ih.prototype, "busy", void 0), Ih = J([z("ods-conflict-dialog")], Ih);
//#endregion
//#region node_modules/lit-html/directive-helpers.js
var { I: Lh } = vl, Rh = (e) => e, zh = () => document.createComment(""), Bh = (e, t, n) => {
	let r = e._$AA.parentNode, i = t === void 0 ? e._$AB : t._$AA;
	if (n === void 0) n = new Lh(r.insertBefore(zh(), i), r.insertBefore(zh(), i), e, e.options);
	else {
		let t = n._$AB.nextSibling, a = n._$AM, o = a !== e;
		if (o) {
			let t;
			n._$AQ?.(e), n._$AM = e, n._$AP !== void 0 && (t = e._$AU) !== a._$AU && n._$AP(t);
		}
		if (t !== i || o) {
			let e = n._$AA;
			for (; e !== t;) {
				let t = Rh(e).nextSibling;
				Rh(r).insertBefore(e, i), e = t;
			}
		}
	}
	return n;
}, Vh = (e, t, n = e) => (e._$AI(t, n), e), Hh = {}, Uh = (e, t = Hh) => e._$AH = t, Wh = (e) => e._$AH, Gh = (e) => {
	e._$AR(), e._$AA.remove();
}, Kh = (e, t, n) => {
	let r = /* @__PURE__ */ new Map();
	for (let i = t; i <= n; i++) r.set(e[i], i);
	return r;
}, qh = Ol(class extends kl {
	constructor(e) {
		if (super(e), e.type !== Dl.CHILD) throw Error("repeat() can only be used in text expressions");
	}
	dt(e, t, n) {
		let r;
		n === void 0 ? n = t : t !== void 0 && (r = t);
		let i = [], a = [], o = 0;
		for (let t of e) i[o] = r ? r(t, o) : o, a[o] = n(t, o), o++;
		return {
			values: a,
			keys: i
		};
	}
	render(e, t, n) {
		return this.dt(e, t, n).values;
	}
	update(e, [t, n, r]) {
		let i = Wh(e), { values: a, keys: o } = this.dt(t, n, r);
		if (!Array.isArray(i)) return this.ut = o, a;
		let s = this.ut ??= [], c = [], l, u, d = 0, f = i.length - 1, p = 0, m = a.length - 1;
		for (; d <= f && p <= m;) if (i[d] === null) d++;
		else if (i[f] === null) f--;
		else if (s[d] === o[p]) c[p] = Vh(i[d], a[p]), d++, p++;
		else if (s[f] === o[m]) c[m] = Vh(i[f], a[m]), f--, m--;
		else if (s[d] === o[m]) c[m] = Vh(i[d], a[m]), Bh(e, c[m + 1], i[d]), d++, m--;
		else if (s[f] === o[p]) c[p] = Vh(i[f], a[p]), Bh(e, i[d], i[f]), f--, p++;
		else if (l === void 0 && (l = Kh(o, p, m), u = Kh(s, d, f)), l.has(s[d])) {
			if (l.has(s[f])) {
				let t = u.get(o[p]), n = t === void 0 ? null : i[t];
				if (n === null) {
					let t = Bh(e, i[d]);
					Vh(t, a[p]), c[p] = t;
				} else c[p] = Vh(n, a[p]), Bh(e, i[d], n), i[t] = null;
				p++;
			} else Gh(i[f]), f--;
		} else Gh(i[d]), d++;
		for (; p <= m;) {
			let t = Bh(e, c[m + 1]);
			Vh(t, a[p]), c[p++] = t;
		}
		for (; d <= f;) {
			let e = i[d++];
			e !== null && Gh(e);
		}
		return this.ut = o, Uh(e, c), il;
	}
}), Jh = () => i.dashboardStatus, Yh = class extends R {
	constructor(...e) {
		super(...e), this.language = "en", this.notice = "", this.error = "", this.busy = !1, this.loadError = "", this.pictures = /* @__PURE__ */ new Map(), this.reading = 0, this.modal = new jh(this, () => this.close());
	}
	static {
		this.styles = [
			G,
			K,
			kh,
			Ah,
			F`
      .dialog {
        display: flex;
        flex-direction: column;
        width: min(620px, 100%);
        overflow: hidden;
      }
      .dialog h2 {
        overflow-wrap: anywhere;
      }
      .introduction {
        display: grid;
        gap: 8px;
        padding: 4px 20px 12px;
        font-size: 13px;
        line-height: 1.5;
      }
      .introduction p {
        margin: 0;
        color: var(--studio-muted);
      }
      .versions {
        flex: 1 1 auto;
        min-height: 0;
        margin: 0;
        padding: 0 20px 16px;
        overflow: auto;
        list-style: none;
      }
      .version {
        display: grid;
        grid-template-columns: 150px minmax(0, 1fr);
        gap: 14px;
        padding: 12px 0;
        border-top: 1px solid var(--studio-border);
      }
      .picture {
        display: grid;
        place-items: center;
        height: 104px;
        padding: 6px;
        border-radius: 8px;
        background: var(--secondary-background-color, #f3f5f6);
        color: var(--studio-muted);
        font-size: 12px;
        text-align: center;
        overflow: hidden;
      }
      .picture img {
        display: block;
        max-width: 100%;
        max-height: 92px;
      }
      .copy {
        display: grid;
        align-content: center;
        justify-items: start;
        gap: 4px;
        min-width: 0;
        font-size: 13px;
      }
      .copy span {
        max-width: 100%;
        color: var(--studio-muted);
        overflow-wrap: anywhere;
      }
      .restore {
        margin-top: 4px;
        padding: 7px 12px;
        border: 1px solid var(--studio-border);
        border-radius: 8px;
        background: var(--studio-surface);
        color: var(--studio-accent);
        font: inherit;
        font-weight: 600;
        cursor: pointer;
      }
      .restore:hover,
      .restore:focus-visible {
        border-color: var(--studio-accent);
        background: var(--studio-accent-soft);
      }
      .restore[aria-disabled="true"] {
        opacity: 0.55;
        cursor: default;
      }
      @media (max-width: 480px) {
        .version {
          grid-template-columns: 96px minmax(0, 1fr);
        }
        .picture {
          height: 80px;
        }
        .picture img {
          max-height: 68px;
        }
      }
    `
		];
	}
	willUpdate(e) {
		let t = e.get("busy") === !0 && !this.busy;
		(e.has("dashboard") || t) && this.read();
	}
	updated(e) {
		e.has("notice") && this.notice && this.modal.focus();
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this.reading += 1;
	}
	close() {
		this.busy || W(this, "versions-close");
	}
	restore(e) {
		this.busy || W(this, "version-restore", { version: e });
	}
	async read() {
		let { hass: e, dashboard: t } = this;
		if (!e) return;
		this.reading += 1;
		let { reading: n } = this;
		try {
			let r = await Lf(e, t.id);
			if (n !== this.reading) return;
			this.versions = r, this.loadError = "";
		} catch (e) {
			n === this.reading && (this.loadError = this.reasonFor(e));
			return;
		}
		await this.draw(e, t.id, n);
	}
	reasonFor(e) {
		let t = of(e);
		return t === "not_found" ? i.app.dashboardChanged : t === "versions_unreadable" ? i.versions.unreadable : U(e, i.versions.loadFailed);
	}
	async draw(e, t, n) {
		for (let { updatedAt: r, error: i } of this.versions ?? []) {
			let a = this.pictures.get(r);
			if (i || a && "url" in a) continue;
			let o = await this.pictureOf(e, t, r);
			if (this.pictures = new Map(this.pictures).set(r, o), n !== this.reading) return;
		}
	}
	async pictureOf(e, t, n) {
		try {
			return { url: await Rf(e, t, n) };
		} catch (e) {
			return { error: U(e, i.versions.noPicture) };
		}
	}
	renderPicture(e) {
		if (e.error) return I`
        ${i.versions.noPicture}
      `;
		let t = this.pictures.get(e.updatedAt);
		if (!t) return I`
        ${i.versions.drawing}
      `;
		if ("error" in t) return I`
        <span title=${t.error}>${i.versions.noPicture}</span>
      `;
		let n = Nd(e, this.language);
		return I`
      <img src=${t.url} alt=${i.versions.picture(n)} />
    `;
	}
	renderChoice(e) {
		if (e.error) return I`
        <span>${i.versions.broken} ${e.error}</span>
      `;
		let t = Nd(e, this.language);
		return I`
      <button
        type="button"
        class="restore"
        aria-label=${i.versions.restoreLabel(t)}
        aria-disabled=${this.busy}
        @click=${() => this.restore(e)}
      >
        ${i.versions.restore}
      </button>
    `;
	}
	renderVersion(e) {
		let t = Jh()[e.status], n = e.name || i.gallery.broken.unnamed;
		return I`
      <li class="version">
        <div class="picture">${this.renderPicture(e)}</div>
        <div class="copy">
          <strong>${Nd(e, this.language)}</strong>
          <span>${t ? `${n} · ${t}` : n}</span>
          ${this.renderChoice(e)}
        </div>
      </li>
    `;
	}
	renderList() {
		return this.versions?.length ? I`
      <ul class="versions" aria-label=${i.versions.list}>
        ${qh(this.versions, ({ updatedAt: e }) => e, (e) => this.renderVersion(e))}
      </ul>
    ` : L;
	}
	renderPlaceholder() {
		return this.loadError || this.versions?.length ? L : I`
      <p>${this.versions ? i.versions.empty : i.versions.loading}</p>
    `;
	}
	renderMessage() {
		let e = this.error || this.loadError;
		return e ? I`
        <ha-alert alert-type="error" role="alert">${e}</ha-alert>
      ` : this.notice ? I`
      <ha-alert alert-type="success" role="status">${this.notice}</ha-alert>
    ` : L;
	}
	render() {
		let e = Nd(this.dashboard, this.language);
		return I`
      <dialog
        class="scrim"
        tabindex="-1"
        aria-labelledby="versions-title"
        aria-describedby="versions-hint"
      >
        <section class="dialog">
          <header>
            <div>
              <span class="eyebrow">${this.dashboard.name || i.gallery.broken.unnamed}</span>
              <h2 id="versions-title">${i.versions.title}</h2>
            </div>
          </header>
          <div class="introduction">
            <p id="versions-hint">${i.versions.hint}</p>
            <p>${i.versions.current(e)}</p>
            ${this.renderMessage()} ${this.renderPlaceholder()}
          </div>
          ${this.renderList()}
          <footer>
            <ha-button appearance="plain" @click=${this.close}>
              ${i.versions.close}
            </ha-button>
          </footer>
        </section>
      </dialog>
    `;
	}
};
J([B({ attribute: !1 })], Yh.prototype, "hass", void 0), J([B({ attribute: !1 })], Yh.prototype, "dashboard", void 0), J([B()], Yh.prototype, "language", void 0), J([B()], Yh.prototype, "notice", void 0), J([B()], Yh.prototype, "error", void 0), J([B({ type: Boolean })], Yh.prototype, "busy", void 0), J([V()], Yh.prototype, "versions", void 0), J([V()], Yh.prototype, "loadError", void 0), J([V()], Yh.prototype, "pictures", void 0), Yh = J([z("ods-versions-dialog")], Yh);
//#endregion
//#region src/visible-text.ts
var Xh = /[\p{C}\p{Z}\p{White_Space}\p{Default_Ignorable_Code_Point}\u2800]+/gu, Zh = /(.)\1*/gsu, Qh = 2048, $h = (e) => e === " " ? e : e.replace(Zh, (e, t) => {
	let n = (t.codePointAt(0) ?? 0).toString(16), r = e.length / t.length, i = r > 1 ? `×${r}` : "";
	return `\\u{${n.padStart(4, "0")}}${i}`;
}), eg = (e) => {
	let t = [...e.replace(Xh, $h)];
	return {
		text: t.slice(0, Qh).join(""),
		hidden: Math.max(0, t.length - Qh)
	};
}, tg = (e) => e.map((e) => eg(e).text).join(", "), ng = class extends R {
=======
q([B({ attribute: !1 })], jh.prototype, "conflict", void 0), q([B()], jh.prototype, "language", void 0), q([B()], jh.prototype, "error", void 0), q([B({ type: Boolean })], jh.prototype, "busy", void 0), jh = q([z("ods-conflict-dialog")], jh);
//#endregion
//#region src/visible-text.ts
var Mh = /[\p{C}\p{Z}\p{White_Space}\p{Default_Ignorable_Code_Point}\u2800]+/gu, Nh = /(.)\1*/gsu, Ph = 2048, Fh = (e) => e === " " ? e : e.replace(Nh, (e, t) => {
	let n = (t.codePointAt(0) ?? 0).toString(16), r = e.length / t.length, i = r > 1 ? `×${r}` : "";
	return `\\u{${n.padStart(4, "0")}}${i}`;
}), Ih = (e) => {
	let t = [...e.replace(Mh, Fh)];
	return {
		text: t.slice(0, Ph).join(""),
		hidden: Math.max(0, t.length - Ph)
	};
}, Lh = (e) => e.map((e) => Ih(e).text).join(", "), Rh = class extends R {
>>>>>>> origin/studio_v2
	constructor(...e) {
		super(...e), this.addresses = [], this.leftOut = /* @__PURE__ */ new Set();
	}
	static {
		this.styles = [G, F`
      :host {
        display: grid;
        gap: 12px;
      }
      ul {
        display: grid;
        gap: 8px;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      li {
        display: grid;
        gap: 6px;
        min-width: 0;
        padding: 10px 12px;
        border: 1px solid var(--studio-border);
        border-radius: 8px;
      }
      code {
        display: block;
        max-height: 96px;
        overflow: auto;
        font-family: var(--code-font-family, monospace);
        font-size: 12px;
        overflow-wrap: anywhere;
        white-space: pre-wrap;
        direction: ltr;
        unicode-bidi: isolate;
        user-select: text;
      }
      p {
        margin: 0;
        color: var(--studio-muted);
        overflow-wrap: anywhere;
      }
      .template {
        color: var(--studio-text);
        font-weight: 500;
      }
      label {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr);
        gap: 8px;
      }
      input {
        margin: 3px 0 0;
      }
      .server {
        display: block;
        color: var(--studio-text);
        font-weight: 600;
        overflow-wrap: anywhere;
        direction: ltr;
        unicode-bidi: isolate;
      }
      .every {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .effect {
        display: grid;
        gap: 6px;
      }
    `];
	}
	onChange(e, t) {
		t.target instanceof HTMLInputElement && W(this, "import-leave-out", {
			ids: [e],
			leaveOut: t.target.checked
		});
	}
	chooseEvery(e) {
		let t = this.addresses.map(({ id: e }) => e);
		W(this, "import-leave-out", {
			ids: t,
			leaveOut: e
		});
	}
	renderEvery() {
		if (this.addresses.length < 2) return L;
		let e = i.importDialog.webAddresses;
		return I`
      <div class="every">
        <ha-button appearance="plain" @click=${() => this.chooseEvery(!0)}>
          ${e.leaveAllOut}
        </ha-button>
        <ha-button appearance="plain" @click=${() => this.chooseEvery(!1)}>
          ${e.keepAll}
        </ha-button>
      </div>
    `;
	}
	effectsOf(e) {
		if (!this.leftOut.has(e.id)) return [];
		let { images: t, widgets: n } = e, r = i.importDialog.webAddresses;
<<<<<<< HEAD
		return [...t.length > 0 ? [r.imagesLeftOut(tg(t))] : [], ...n.length > 0 ? [r.optionsLeftOut(tg(n))] : []];
=======
		return [...t.length > 0 ? [r.imagesLeftOut(Lh(t))] : [], ...n.length > 0 ? [r.optionsLeftOut(Lh(n))] : []];
>>>>>>> origin/studio_v2
	}
	renderChoice(e, t) {
		let n = i.importDialog.webAddresses, r = e.servers.length > 0 ? n.otherServerUnknown : n.serverUnknown, a = [...e.servers, ...e.serverUnknown ? [r] : []];
		return I`
      <label>
        <input
          type="checkbox"
          aria-describedby=${t}
          .checked=${this.leftOut.has(e.id)}
          @change=${(t) => this.onChange(e.id, t)}
        />
        <span>
          ${n.leaveOut}
          ${a.map((e) => I`
              <span class="server">${e}</span>
            `)}
        </span>
      </label>
    `;
	}
	renderEntry(e, t) {
<<<<<<< HEAD
		let n = i.importDialog.webAddresses, r = eg(e.address), a = `address-${t}`;
=======
		let n = i.importDialog.webAddresses, r = Ih(e.address), a = `address-${t}`;
>>>>>>> origin/studio_v2
		return I`
      <li>
        ${this.renderChoice(e, a)}
        <code id=${a} tabindex="0">${r.text}</code>
        ${r.hidden > 0 ? I`
                <p>${n.shortened(r.hidden)}</p>
              ` : L}
<<<<<<< HEAD
        <p>${n.usedBy(tg([...e.images, ...e.widgets]))}</p>
=======
        <p>${n.usedBy(Lh([...e.images, ...e.widgets]))}</p>
>>>>>>> origin/studio_v2
        ${e.template ? I`
                <p class="template">${n.template}</p>
              ` : L}
        <div class="effect" aria-live="polite">
          ${this.effectsOf(e).map((e) => I`
              <p>${e}</p>
            `)}
        </div>
      </li>
    `;
	}
	render() {
		let e = i.importDialog.webAddresses;
		return I`
      <ha-alert alert-type="warning">
        <strong>${e.title}</strong>
        <br />
        ${e.help}
      </ha-alert>
      ${this.renderEvery()}
      <ul>
        ${this.addresses.map((e, t) => this.renderEntry(e, t))}
      </ul>
    `;
	}
};
<<<<<<< HEAD
J([B({ attribute: !1 })], ng.prototype, "addresses", void 0), J([B({ attribute: !1 })], ng.prototype, "leftOut", void 0), ng = J([z("ods-import-addresses")], ng);
//#endregion
//#region src/ods-import-entities.ts
var rg = "entity", ig = class extends R {
=======
q([B({ attribute: !1 })], Rh.prototype, "addresses", void 0), q([B({ attribute: !1 })], Rh.prototype, "leftOut", void 0), Rh = q([z("ods-import-addresses")], Rh);
//#endregion
//#region src/ods-import-entities.ts
var zh = "entity", Bh = class extends R {
>>>>>>> origin/studio_v2
	constructor(...e) {
		super(...e), this.missingWidgets = [], this.entities = {}, this.slots = {}, this.schemas = /* @__PURE__ */ new Map();
	}
	static {
		this.styles = [G, F`
      :host {
        display: grid;
        gap: 12px;
      }
      ul {
        display: grid;
        gap: 8px;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      li > div {
        display: grid;
        gap: 6px;
        min-width: 0;
        padding: 10px 12px;
        border: 1px solid var(--studio-border);
        border-radius: 8px;
      }
      h3,
      p {
        margin: 0;
      }
      h3 {
        font-size: 14px;
      }
      p {
        color: var(--studio-muted);
        overflow-wrap: anywhere;
      }
      .name {
        color: var(--studio-text);
        font-weight: 600;
      }
      .important {
        color: var(--studio-text);
        font-weight: 500;
      }
      code {
        display: block;
        max-height: 96px;
        overflow: auto;
        font-family: var(--code-font-family, monospace);
        font-size: 12px;
        overflow-wrap: anywhere;
        white-space: pre-wrap;
        direction: ltr;
        unicode-bidi: isolate;
        user-select: text;
      }
    `];
	}
	willUpdate(e) {
		e.has("questions") && (this.schemas = /* @__PURE__ */ new Map());
	}
	schemaFor(e, t, n = []) {
		let r = JSON.stringify([t, n]), a = this.schemas.get(r);
		if (a) return a;
<<<<<<< HEAD
		let o = sm(e, t), s = {
			...o && { include_entities: o },
			...n.length > 0 && { exclude_entities: n }
		}, c = [{
			name: rg,
=======
		let o = nm(e, t), s = {
			...o && { include_entities: o },
			...n.length > 0 && { exclude_entities: n }
		}, c = [{
			name: zh,
>>>>>>> origin/studio_v2
			label: i.importDialog.entities.yours,
			selector: { entity: s }
		}];
		return this.schemas.set(r, c), c;
	}
	renderPicker(e, t, n) {
		return I`
      <ha-form
        .hass=${this.hass}
<<<<<<< HEAD
        .data=${t === void 0 ? {} : { [rg]: t }}
=======
        .data=${t === void 0 ? {} : { [zh]: t }}
>>>>>>> origin/studio_v2
        .schema=${e}
        .computeLabel=${(e) => e.label}
        @value-changed=${(e) => {
			e.stopPropagation();
<<<<<<< HEAD
			let t = e.detail.value[rg];
=======
			let t = e.detail.value[zh];
>>>>>>> origin/studio_v2
			n(typeof t == "string" && t ? t : void 0);
		}}
      ></ha-form>
    `;
	}
	renderChoice({ fits: e, unknownFilter: t }, n) {
		let { questions: r } = this, a = i.importDialog.entities;
		return !r || t ? I`
        <p class="important">${a.unknownFilter}</p>
<<<<<<< HEAD
      ` : sm(r, e)?.length === 0 ? I`
=======
      ` : nm(r, e)?.length === 0 ? I`
>>>>>>> origin/studio_v2
      <p class="important">${a.nothingFits}</p>
    ` : n(r);
	}
	renderUsers(e) {
		return I`
<<<<<<< HEAD
      <p>${i.importDialog.entities.usedBy(tg(e))}</p>
=======
      <p>${i.importDialog.entities.usedBy(Lh(e))}</p>
>>>>>>> origin/studio_v2
    `;
	}
	renderEntity(e, t) {
		let n = i.importDialog.entities, r = this.hass?.states?.[e.id]?.attributes?.friendly_name, a = typeof r == "string" ? r : e.id;
		return I`
      <li>
        <div role="group" aria-labelledby=${`entity-${t}`}>
<<<<<<< HEAD
          <code id=${`entity-${t}`}>${eg(e.id).text}</code>
          <p class=${e.exists ? "" : "important"}>
            ${e.exists ? n.exists(eg(a).text) : n.missing}
          </p>
          ${this.renderUsers(cm(e.usedBy))}
          ${this.renderChoice(e, (t) => this.renderPicker(this.schemaFor(t, e.fits), this.entities[e.id], (t) => W(this, "import-entity-choose", {
=======
          <code id=${`entity-${t}`}>${Ih(e.id).text}</code>
          <p class=${e.exists ? "" : "important"}>
            ${e.exists ? n.exists(Ih(a).text) : n.missing}
          </p>
          ${this.renderUsers(rm(e.usedBy))}
          ${this.renderChoice(e, (t) => this.renderPicker(this.schemaFor(t, e.fits), this.entities[e.id], (t) => U(this, "import-entity-choose", {
>>>>>>> origin/studio_v2
			id: e.id,
			chosen: t
		})))}
        </div>
      </li>
    `;
	}
	changeSlot(e, t, n) {
		let r = this.slots[e.id] ?? [], i = [...r.slice(0, t), ...r.slice(t + 1)], a = n ? [
			...r.slice(0, t),
			n,
			...r.slice(t + 1)
		] : i;
		W(this, "import-slot-choose", {
			id: e.id,
			chosen: a
		});
	}
	renderSlotPickers(e, t) {
		let n = this.slots[e.id] ?? [];
		return (n.length < e.max ? [...n, void 0] : n).map((r, i) => this.renderPicker(this.schemaFor(t, e.fits, n.filter((e) => e !== r)), r, (t) => this.changeSlot(e, i, t)));
	}
	renderSlot(e, t) {
		let n = i.importDialog.entities;
		return I`
      <li>
        <div role="group" aria-labelledby=${`slot-${t}`}>
          <span id=${`slot-${t}`} class="name">
<<<<<<< HEAD
            ${eg(e.label).text}
=======
            ${Ih(e.label).text}
>>>>>>> origin/studio_v2
          </span>
          ${this.renderUsers(e.usedBy)}
          ${e.max > 1 ? I`
                  <p>${n.upTo(e.max)}</p>
                ` : L}
          ${this.renderChoice(e, (t) => this.renderSlotPickers(e, t))}
        </div>
      </li>
    `;
	}
	renderTemplate(e) {
		let t = i.importDialog.entities;
		return I`
      <li>
        <div>
<<<<<<< HEAD
          <code tabindex="0">${eg(e.template).text}</code>
=======
          <code tabindex="0">${Ih(e.template).text}</code>
>>>>>>> origin/studio_v2
          ${e.unclear ? I`
                  <p class="important">${t.unclear}</p>
                ` : L}
          ${e.entities.length > 0 ? I`
<<<<<<< HEAD
                  <p>${t.inTemplate(tg(e.entities))}</p>
                ` : L}
          ${this.renderUsers(cm(e.usedBy))}
=======
                  <p>${t.inTemplate(Lh(e.entities))}</p>
                ` : L}
          ${this.renderUsers(rm(e.usedBy))}
>>>>>>> origin/studio_v2
        </div>
      </li>
    `;
	}
	renderTemplates(e) {
		if (e.length === 0) return L;
		let t = i.importDialog.entities;
		return I`
      <h3>${t.templatesTitle}</h3>
      <p>${t.templatesHelp}</p>
      <ul>
        ${e.map((e) => this.renderTemplate(e))}
      </ul>
    `;
	}
	renderWidgets(e, t) {
		return e.length === 0 ? L : I`
<<<<<<< HEAD
      <ha-alert alert-type="info">${t(tg(e))}</ha-alert>
=======
      <ha-alert alert-type="info">${t(Lh(e))}</ha-alert>
>>>>>>> origin/studio_v2
    `;
	}
	render() {
		if (!this.questions) return L;
		let { entities: e, slots: t, templates: n, unclearWidgets: r, tooMany: a } = this.questions, o = i.importDialog.entities;
		return I`
      ${a ? I`
              <ha-alert alert-type="warning">${o.tooMany}</ha-alert>
            ` : L}
      ${e.length > 0 ? I`
              <p>${o.help}</p>
            ` : L}
      ${t.length > 0 ? I`
              <p>${o.slotsHelp}</p>
              <ul>
                ${t.map((e, t) => this.renderSlot(e, t))}
              </ul>
            ` : L}
      <ul>
        ${e.map((e, t) => this.renderEntity(e, t))}
      </ul>
      ${this.renderTemplates(n)}
      ${this.renderWidgets(r, o.unclearWidgets)}
      ${this.renderWidgets(this.missingWidgets, o.notInstalled)}
    `;
	}
};
<<<<<<< HEAD
J([B({ attribute: !1 })], ig.prototype, "hass", void 0), J([B({ attribute: !1 })], ig.prototype, "questions", void 0), J([B({ attribute: !1 })], ig.prototype, "missingWidgets", void 0), J([B({ attribute: !1 })], ig.prototype, "entities", void 0), J([B({ attribute: !1 })], ig.prototype, "slots", void 0), ig = J([z("ods-import-entities")], ig);
//#endregion
//#region src/series.ts
var ag = "entity", og = (e) => e.shape === "objects" && (e.nested ?? []).some((e) => e.shape === "entity"), sg = (e) => typeof e == "object" && !!e && !Array.isArray(e), cg = (e) => Array.isArray(e) ? e.filter(sg) : [], lg = (e, t = "") => {
	let n = (e.nested ?? []).flatMap((e) => e.default === void 0 ? [] : [[e.key, e.default]]);
	return {
		...Object.fromEntries(n),
		[ag]: t
	};
}, ug = (e, t) => t.length < (typeof e.max == "number" ? e.max : t.length + 1), dg = (e, t) => t.length > (typeof e.min == "number" ? e.min : 1), fg = (e, t, n) => e.map((e, r) => r === t ? {
	...e,
	...n
} : e), pg = (e, t) => e.filter((e, n) => n !== t), mg = class extends R {
=======
q([B({ attribute: !1 })], Bh.prototype, "hass", void 0), q([B({ attribute: !1 })], Bh.prototype, "questions", void 0), q([B({ attribute: !1 })], Bh.prototype, "missingWidgets", void 0), q([B({ attribute: !1 })], Bh.prototype, "entities", void 0), q([B({ attribute: !1 })], Bh.prototype, "slots", void 0), Bh = q([z("ods-import-entities")], Bh);
//#endregion
//#region src/series.ts
var Vh = "entity", Hh = (e) => e.shape === "objects" && (e.nested ?? []).some((e) => e.shape === "entity"), Uh = (e) => typeof e == "object" && !!e && !Array.isArray(e), Wh = (e) => Array.isArray(e) ? e.filter(Uh) : [], Gh = (e, t = "") => {
	let n = (e.nested ?? []).flatMap((e) => e.default === void 0 ? [] : [[e.key, e.default]]);
	return {
		...Object.fromEntries(n),
		[Vh]: t
	};
}, Kh = (e, t) => t.length < (typeof e.max == "number" ? e.max : t.length + 1), qh = (e, t) => t.length > (typeof e.min == "number" ? e.min : 1), Jh = (e, t, n) => e.map((e, r) => r === t ? {
	...e,
	...n
} : e), Yh = (e, t) => e.filter((e, n) => n !== t), Xh = class extends R {
>>>>>>> origin/studio_v2
	constructor(...e) {
		super(...e), this.label = "", this.fieldKey = "", this.unit = "", this.placeholder = "", this.value = 0, this.min = 0, this.max = 4096, this.disabled = !1;
	}
	static {
		this.styles = [
<<<<<<< HEAD
			G,
			Cm,
=======
			W,
			vm,
>>>>>>> origin/studio_v2
			F`
      :host {
        display: block;
        min-width: 0;
      }
      .box {
        position: relative;
        width: 100%;
        cursor: text;
      }
      input[type="number"] {
        appearance: textfield;
        -moz-appearance: textfield;
      }
      input[type="number"]::-webkit-inner-spin-button,
      input[type="number"]::-webkit-outer-spin-button {
        appearance: none;
        margin: 0;
      }
      /* On hover the unit moves left and the step buttons appear at the right edge. */
      .steppers {
        position: absolute;
        top: 1px;
        right: 1px;
        bottom: 1px;
        display: none;
        flex-direction: column;
        width: 14px;
      }
      .box:hover:not(.disabled) .steppers,
      .box:focus-within:not(.disabled) .steppers {
        display: flex;
      }
      .box:hover:not(.disabled) .unit,
      .box:focus-within:not(.disabled) .unit {
        margin-right: 12px;
      }
      .steppers button {
        flex: 1;
        min-height: 0;
        padding: 0;
        border: 0;
        border-radius: 3px;
        background: transparent;
        color: var(--studio-muted);
        font-size: 7px;
        line-height: 1;
      }
      .steppers button:hover {
        background: var(--studio-accent-soft);
        color: var(--studio-text);
      }
    `
		];
	}
	showValue() {
		this.input && (this.input.value = this.value === null ? "" : String(this.value));
	}
	step(e, t) {
		let n = this.input;
		if (!n) return;
		let r = t.shiftKey ? 10 : 1, i = Number(n.value || 0) + e * r;
		n.value = String(Math.min(this.max, Math.max(this.min, i))), n.dispatchEvent(new Event("change", { bubbles: !0 }));
	}
	stepUp(e) {
		this.step(1, e);
	}
	stepDown(e) {
		this.step(-1, e);
	}
	renderSteppers() {
		return this.disabled ? L : I`
      <span class="steppers">
        <button
          type="button"
          tabindex="-1"
          aria-label=${i.common.increase}
          @click=${this.stepUp}
        >
          ▲
        </button>
        <button
          type="button"
          tabindex="-1"
          aria-label=${i.common.decrease}
          @click=${this.stepDown}
        >
          ▼
        </button>
      </span>
    `;
	}
	onChange(e) {
		W(this, "field-change", {
			key: this.fieldKey,
			value: Pd(e)
		});
	}
	render() {
		return I`
      <label class="box ${this.disabled ? "disabled" : ""}">
        <span class="inner-label">${this.label}</span>
        <input
          class="mono"
          data-field=${this.fieldKey}
          aria-label=${this.label}
          type="number"
          placeholder=${this.placeholder}
          .value=${this.value === null ? "" : String(this.value)}
          min=${this.min}
          max=${this.max}
          .disabled=${this.disabled}
          @change=${this.onChange}
        />
        ${this.unit ? I`
                <span class="unit">${this.unit}</span>
              ` : L}
        ${this.renderSteppers()}
      </label>
    `;
	}
};
<<<<<<< HEAD
J([B()], mg.prototype, "label", void 0), J([B()], mg.prototype, "fieldKey", void 0), J([B()], mg.prototype, "unit", void 0), J([B()], mg.prototype, "placeholder", void 0), J([B({ attribute: !1 })], mg.prototype, "value", void 0), J([B({ type: Number })], mg.prototype, "min", void 0), J([B({ type: Number })], mg.prototype, "max", void 0), J([B({ type: Boolean })], mg.prototype, "disabled", void 0), J([El("input")], mg.prototype, "input", void 0), mg = J([z("ods-property-field")], mg);
//#endregion
//#region src/ods-anchor-picker.ts
var hg = [
=======
q([B()], Xh.prototype, "label", void 0), q([B()], Xh.prototype, "fieldKey", void 0), q([B()], Xh.prototype, "unit", void 0), q([B()], Xh.prototype, "placeholder", void 0), q([B({ attribute: !1 })], Xh.prototype, "value", void 0), q([B({ type: Number })], Xh.prototype, "min", void 0), q([B({ type: Number })], Xh.prototype, "max", void 0), q([B({ type: Boolean })], Xh.prototype, "disabled", void 0), q([El("input")], Xh.prototype, "input", void 0), Xh = q([z("ods-property-field")], Xh);
//#endregion
//#region src/ods-anchor-picker.ts
var Zh = [
>>>>>>> origin/studio_v2
	"lt",
	"mt",
	"rt",
	"lm",
	"mm",
	"rm",
	"lb",
	"mb",
	"rb"
<<<<<<< HEAD
], gg = (e) => hg.some((t) => t === e), _g = class extends R {
=======
], Qh = (e) => Zh.some((t) => t === e), $h = class extends R {
>>>>>>> origin/studio_v2
	constructor(...e) {
		super(...e), this.value = "", this.disabled = !1;
	}
	static {
		this.styles = [G, F`
      :host {
        display: inline-block;
      }
      .grid {
        display: inline-grid;
        grid-template-columns: repeat(3, 24px);
        gap: 1px;
        padding: 1px;
        overflow: hidden;
        border-radius: 5px;
        background: var(--studio-border);
      }
      button {
        display: grid;
        place-items: center;
        width: 24px;
        height: 24px;
        padding: 0;
        border: 0;
        background: var(--studio-surface);
      }
      button:hover {
        background: var(--studio-accent-soft);
      }
      button:focus-visible {
        outline: 2px solid var(--primary-color);
        outline-offset: -2px;
      }
      .dot {
        width: 4px;
        height: 4px;
        border-radius: 50%;
        background: var(--studio-muted);
      }
      button[aria-pressed="true"] .dot {
        width: 8px;
        height: 8px;
        background: var(--primary-color);
      }
    `];
	}
	choose(e) {
		W(this, "anchor-change", { anchor: e });
	}
	renderPosition(e) {
		let t = i.anchors[e];
		return I`
      <button
        type="button"
        data-anchor=${e}
        title=${t}
        aria-label=${t}
        aria-pressed=${this.value === e ? "true" : "false"}
        .disabled=${this.disabled}
        @click=${() => this.choose(e)}
      >
        <span class="dot"></span>
      </button>
    `;
	}
	render() {
		return I`
      <div class="grid" role="group" aria-label=${i.fields.anchor}>
<<<<<<< HEAD
        ${hg.map((e) => this.renderPosition(e))}
=======
        ${Zh.map((e) => this.renderPosition(e))}
>>>>>>> origin/studio_v2
      </div>
    `;
	}
};
<<<<<<< HEAD
J([B()], _g.prototype, "value", void 0), J([B({ type: Boolean })], _g.prototype, "disabled", void 0), _g = J([z("ods-anchor-picker")], _g);
//#endregion
//#region src/ods-color-picker.ts
var vg = class extends R {
=======
q([B()], $h.prototype, "value", void 0), q([B({ type: Boolean })], $h.prototype, "disabled", void 0), $h = q([z("ods-anchor-picker")], $h);
//#endregion
//#region src/ods-color-picker.ts
var eg = class extends R {
>>>>>>> origin/studio_v2
	constructor(...e) {
		super(...e), this.palette = "bw", this.value = "", this.nullable = !1;
	}
	static {
		this.styles = [G, F`
      :host {
        display: block;
      }
      .grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 6px;
        max-height: 260px;
        overflow: auto;
      }
      button {
        display: flex;
        align-items: center;
        gap: 7px;
        min-width: 0;
        height: 30px;
        padding: 0 8px;
        border: 1px solid var(--studio-border);
        border-radius: 7px;
        background: var(--studio-surface);
        font-size: 11px;
        text-align: start;
      }
      button:hover {
        border-color: var(--primary-color);
      }
      button[aria-pressed="true"] {
        border-color: var(--primary-color);
        box-shadow: inset 0 0 0 1px var(--primary-color);
      }
      .swatch {
        flex: none;
        width: 16px;
        height: 16px;
        border: 1px solid var(--studio-border);
        border-radius: 4px;
      }
      .swatch.none {
        background: repeating-conic-gradient(#bbb 0 25%, #fff 0 50%) 0 0 / 8px
          8px;
      }
      .name {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    `];
	}
	choose(e) {
		W(this, "color-change", { color: e });
	}
	renderChoice(e, t, n) {
		let r = (e ?? "") === this.value;
		return I`
      <button
        type="button"
        data-color=${e ?? "none"}
        aria-pressed=${r ? "true" : "false"}
        @click=${() => this.choose(e)}
      >
        ${n}
        <span class="name">${t}</span>
      </button>
    `;
	}
	renderNone() {
		return this.nullable ? this.renderChoice(null, i.colors.none, I`
        <span class="swatch none"></span>
      `) : L;
	}
	render() {
		return I`
      <div class="grid">
        ${this.renderNone()}
        ${Co[this.palette].map((e) => this.renderChoice(e.value, Do(e.id), I`
              <span class="swatch" style=${`background:${e.hex}`}></span>
            `))}
      </div>
    `;
	}
};
<<<<<<< HEAD
J([B()], vg.prototype, "palette", void 0), J([B()], vg.prototype, "value", void 0), J([B({ type: Boolean })], vg.prototype, "nullable", void 0), vg = J([z("ods-color-picker")], vg);
//#endregion
//#region src/font-faces.ts
var yg = "/api/opendisplay_studio/fonts", bg = "/api/opendisplay_studio/icon-font", xg = "ods-mdi", Sg = /* @__PURE__ */ new Map(), Cg = (e) => `ods-font-${e.name.replace(/[^A-Za-z0-9_-]/g, "_")}-${e.version}`, wg = (e) => `${yg}/${encodeURIComponent(e.name)}?v=${e.version}`, Tg = async (e, t, n) => {
=======
q([B()], eg.prototype, "palette", void 0), q([B()], eg.prototype, "value", void 0), q([B({ type: Boolean })], eg.prototype, "nullable", void 0), eg = q([z("ods-color-picker")], eg);
//#endregion
//#region src/font-faces.ts
var tg = "/api/opendisplay_studio/fonts", ng = "/api/opendisplay_studio/icon-font", rg = "ods-mdi", ig = /* @__PURE__ */ new Map(), ag = (e) => `ods-font-${e.name.replace(/[^A-Za-z0-9_-]/g, "_")}-${e.version}`, og = (e) => `${tg}/${encodeURIComponent(e.name)}?v=${e.version}`, sg = async (e, t, n) => {
>>>>>>> origin/studio_v2
	if (e.fetchWithAuth) try {
		let r = await e.fetchWithAuth(n);
		if (!r.ok) return;
		let i = new FontFace(t, await r.arrayBuffer());
		return await i.load(), document.fonts.add(i), t;
	} catch {
		return;
	}
<<<<<<< HEAD
}, Eg = (e, t, n) => {
	let r = Sg.get(t);
	return r || (r = Tg(e, t, n), Sg.set(t, r)), r;
}, Dg = (e, t) => Eg(e, Cg(t), wg(t)), Og = (e) => Eg(e, xg, bg), kg = "mdi:", Ag = 36, jg = 288, Mg = 6, Ng = (e) => e.startsWith(kg) ? e.slice(4) : e, Pg = (e, t) => {
=======
}, cg = (e, t, n) => {
	let r = ig.get(t);
	return r || (r = sg(e, t, n), ig.set(t, r)), r;
}, lg = (e, t) => cg(e, ag(t), og(t)), ug = (e) => cg(e, rg, ng), dg = "mdi:", fg = 36, pg = 288, mg = 6, hg = (e) => e.startsWith(dg) ? e.slice(4) : e, gg = (e, t) => {
>>>>>>> origin/studio_v2
	let n = t.trim().toLowerCase().split(/\s+/).filter(Boolean);
	if (n.length === 0) return e;
	let r = e.filter((e) => n.every((t) => e.includes(t))), i = n[0], a = r.filter((e) => e.startsWith(i)), o = r.filter((e) => !e.startsWith(i));
	return [...a, ...o];
<<<<<<< HEAD
}, Fg = (e, t) => ({
	first: Math.max(0, Math.floor(e / Ag) - Mg),
	last: Math.min(t, Math.ceil((e + jg) / Ag) + Mg)
}), Ig = class extends R {
=======
}, _g = (e, t) => ({
	first: Math.max(0, Math.floor(e / fg) - mg),
	last: Math.min(t, Math.ceil((e + pg) / fg) + mg)
}), vg = class extends R {
>>>>>>> origin/studio_v2
	constructor(...e) {
		super(...e), this.icons = [], this.glyphs = {}, this.value = "", this.iconFontReady = !1, this.search = "", this.listScroll = 0;
	}
	static {
		this.styles = [
<<<<<<< HEAD
			G,
			Cm,
=======
			W,
			vm,
>>>>>>> origin/studio_v2
			F`
      :host {
        display: block;
      }
      .list {
        position: relative;
<<<<<<< HEAD
        height: ${jg}px;
=======
        height: ${pg}px;
>>>>>>> origin/studio_v2
        margin-top: 8px;
        overflow: auto;
        overscroll-behavior: contain;
      }
      .rows {
        position: absolute;
        inset-inline: 0;
        top: 0;
      }
      .list button {
        display: flex;
        align-items: center;
        gap: 10px;
        width: 100%;
<<<<<<< HEAD
        height: ${Ag}px;
=======
        height: ${fg}px;
>>>>>>> origin/studio_v2
        padding: 0 8px;
        border: 1px solid transparent;
        border-radius: 7px;
        background: transparent;
        color: var(--studio-text);
        font-size: 12px;
        text-align: start;
      }
      .list button span {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .list button:hover {
        background: var(--studio-accent-soft);
      }
      .list button[aria-pressed="true"] {
        border-color: var(--primary-color);
        color: var(--primary-color);
      }
      ha-icon {
        flex: none;
        --mdc-icon-size: 22px;
        width: 22px;
        height: 22px;
      }
      /* The icon as one character of the font the renderer draws icons with. */
      .glyph {
        flex: none;
        width: 22px;
<<<<<<< HEAD
        font-family: "${_c(xg)}";
=======
        font-family: "${_c(rg)}";
>>>>>>> origin/studio_v2
        font-size: 22px;
        line-height: 22px;
        text-align: center;
      }
      .empty {
        padding: 12px 0 4px;
        color: var(--studio-muted);
        font-size: 11px;
      }
    `
		];
	}
	willUpdate(e) {
		e.has("hass") && this.hass && !this.iconFontReady && this.loadGlyphs(this.hass);
	}
	async loadGlyphs(e) {
<<<<<<< HEAD
		this.iconFontReady = await Og(e) !== void 0;
=======
		this.iconFontReady = await ug(e) !== void 0;
>>>>>>> origin/studio_v2
	}
	onSearch(e) {
		e.target instanceof HTMLInputElement && (this.search = e.target.value, this.listScroll = 0, this.list?.scrollTo({ top: 0 }));
	}
	onScroll(e) {
		e.target instanceof HTMLElement && (this.listScroll = e.target.scrollTop);
	}
	choose(e) {
		W(this, "icon-change", { icon: e });
	}
	renderPicture(e) {
		let t = this.glyphs[e];
		return this.iconFontReady && t ? I`
        <span class="glyph" aria-hidden="true">${t}</span>
      ` : I`
<<<<<<< HEAD
      <ha-icon icon=${`${kg}${e}`}></ha-icon>
=======
      <ha-icon icon=${`${dg}${e}`}></ha-icon>
>>>>>>> origin/studio_v2
    `;
	}
	renderIcon(e) {
		return I`
      <button
        type="button"
        title=${e}
        aria-label=${e}
<<<<<<< HEAD
        aria-pressed=${e === Ng(this.value) ? "true" : "false"}
=======
        aria-pressed=${e === hg(this.value) ? "true" : "false"}
>>>>>>> origin/studio_v2
        @click=${() => this.choose(e)}
      >
        ${this.renderPicture(e)}
        <span>${e}</span>
      </button>
    `;
	}
	renderResults() {
<<<<<<< HEAD
		let e = Pg(this.icons, this.search);
		if (e.length === 0) return I`
        <p class="empty">${i.iconPicker.noMatch}</p>
      `;
		let { first: t, last: n } = Fg(this.listScroll, e.length);
		return I`
      <div class="list" @scroll=${this.onScroll}>
        <div style=${H({ height: `${e.length * Ag}px` })}>
          <div
            class="rows"
            style=${H({ top: `${t * Ag}px` })}
=======
		let e = gg(this.icons, this.search);
		if (e.length === 0) return I`
        <p class="empty">${i.iconPicker.noMatch}</p>
      `;
		let { first: t, last: n } = _g(this.listScroll, e.length);
		return I`
      <div class="list" @scroll=${this.onScroll}>
        <div style=${H({ height: `${e.length * fg}px` })}>
          <div
            class="rows"
            style=${H({ top: `${t * fg}px` })}
>>>>>>> origin/studio_v2
          >
            ${e.slice(t, n).map((e) => this.renderIcon(e))}
          </div>
        </div>
      </div>
    `;
	}
	render() {
		return I`
      <div class="box">
        <input
          type="search"
          aria-label=${i.iconPicker.search}
          placeholder=${i.iconPicker.search}
          .value=${this.search}
          @input=${this.onSearch}
        />
      </div>
      ${this.renderResults()}
    `;
	}
};
<<<<<<< HEAD
J([B({ attribute: !1 })], Ig.prototype, "hass", void 0), J([B({ attribute: !1 })], Ig.prototype, "icons", void 0), J([B({ attribute: !1 })], Ig.prototype, "glyphs", void 0), J([B()], Ig.prototype, "value", void 0), J([V()], Ig.prototype, "iconFontReady", void 0), J([V()], Ig.prototype, "search", void 0), J([V()], Ig.prototype, "listScroll", void 0), J([El(".list")], Ig.prototype, "list", void 0), Ig = J([z("ods-icon-picker")], Ig);
//#endregion
//#region src/ods-popover.ts
var Lg = 6, Rg = 8, zg = class extends R {
=======
q([B({ attribute: !1 })], vg.prototype, "hass", void 0), q([B({ attribute: !1 })], vg.prototype, "icons", void 0), q([B({ attribute: !1 })], vg.prototype, "glyphs", void 0), q([B()], vg.prototype, "value", void 0), q([V()], vg.prototype, "iconFontReady", void 0), q([V()], vg.prototype, "search", void 0), q([V()], vg.prototype, "listScroll", void 0), q([El(".list")], vg.prototype, "list", void 0), vg = q([z("ods-icon-picker")], vg);
//#endregion
//#region src/ods-popover.ts
var yg = 6, bg = 8, xg = class extends R {
>>>>>>> origin/studio_v2
	constructor(...e) {
		super(...e), this.heading = "", this.width = 220, this.resizeObserver = new ResizeObserver(() => this.place()), this.onOutsidePointer = (e) => {
			e.composedPath().includes(this) || (this.focusedBefore = void 0, this.close());
		}, this.onKey = (e) => {
			e.key === "Escape" && (e.stopPropagation(), e.preventDefault(), this.close());
		};
	}
	static {
		this.styles = [G, F`
      :host {
        display: contents;
      }
      .popover {
        /* In the top layer, so no ancestor of the panel can offset a fixed position. */
        position: fixed;
        inset: auto;
        margin: 0;
        z-index: 1100;
        max-height: calc(100vh - 16px);
        overflow: auto;
        padding: 10px 12px 12px;
        border: 1px solid var(--studio-border);
        border-radius: 12px;
        background: var(--studio-surface);
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.22);
        user-select: none;
      }
      header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 8px;
      }
      h3 {
        margin: 0;
        color: var(--studio-muted);
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.06em;
        text-transform: uppercase;
      }
      .close {
        display: grid;
        place-items: center;
        width: 20px;
        height: 20px;
        padding: 0;
        border: 0;
        border-radius: 5px;
        background: transparent;
        color: var(--studio-muted);
      }
      .close:hover {
        background: var(--studio-accent-soft);
        color: var(--studio-text);
      }
    `];
	}
	connectedCallback() {
		super.connectedCallback(), this.focusedBefore = Hd(), window.addEventListener("pointerdown", this.onOutsidePointer, !0), window.addEventListener("keydown", this.onKey, !0);
	}
	disconnectedCallback() {
		window.removeEventListener("pointerdown", this.onOutsidePointer, !0), window.removeEventListener("keydown", this.onKey, !0), this.resizeObserver.disconnect(), super.disconnectedCallback(), this.focusedBefore?.focus({ preventScroll: !0 });
	}
	updated() {
		let e = this.panel;
		e && !e.matches(":popover-open") && e.showPopover(), e && e !== this.observed && (this.observed = e, this.resizeObserver.observe(e)), this.place();
	}
	close() {
		W(this, "popover-close");
	}
	place() {
		let e = this.panel;
		if (!e || !this.anchor) return;
<<<<<<< HEAD
		let t = e.offsetHeight, n = this.anchor.bottom + Lg, r = n + t + Rg <= window.innerHeight ? n : this.anchor.top - Lg - t, i = Math.min(this.width, window.innerWidth - 16), a = Math.min(Math.max(Rg, this.anchor.left), window.innerWidth - i - Rg);
		e.style.top = `${Math.max(Rg, r)}px`, e.style.left = `${a}px`, e.style.width = `${i}px`;
=======
		let t = e.offsetHeight, n = this.anchor.bottom + yg, r = n + t + bg <= window.innerHeight ? n : this.anchor.top - yg - t, i = Math.min(this.width, window.innerWidth - 16), a = Math.min(Math.max(bg, this.anchor.left), window.innerWidth - i - bg);
		e.style.top = `${Math.max(bg, r)}px`, e.style.left = `${a}px`, e.style.width = `${i}px`;
>>>>>>> origin/studio_v2
	}
	render() {
		return this.anchor ? I`
      <div
        class="popover"
        popover="manual"
        role="dialog"
        aria-label=${this.heading}
      >
        <header>
          <h3>${this.heading}</h3>
          <button
            type="button"
            class="close"
            aria-label=${i.common.close}
            @click=${this.close}
          >
            <ha-icon icon="mdi:close"></ha-icon>
          </button>
        </header>
        <slot></slot>
      </div>
    ` : L;
	}
};
<<<<<<< HEAD
J([B()], zg.prototype, "heading", void 0), J([B({ attribute: !1 })], zg.prototype, "anchor", void 0), J([B({ type: Number })], zg.prototype, "width", void 0), J([El(".popover")], zg.prototype, "panel", void 0), zg = J([z("ods-popover")], zg);
//#endregion
//#region src/ods-icon-field.ts
var Bg = "mdi:", Vg = -1, Hg = class extends R {
=======
q([B()], xg.prototype, "heading", void 0), q([B({ attribute: !1 })], xg.prototype, "anchor", void 0), q([B({ type: Number })], xg.prototype, "width", void 0), q([El(".popover")], xg.prototype, "panel", void 0), xg = q([z("ods-popover")], xg);
//#endregion
//#region src/ods-icon-field.ts
var Sg = "mdi:", Cg = -1, wg = class extends R {
>>>>>>> origin/studio_v2
	constructor(...e) {
		super(...e), this.disabled = !1, this.names = [], this.glyphs = {}, this.closedAt = 0;
	}
	static {
		this.styles = [
<<<<<<< HEAD
			G,
			Cm,
=======
			W,
			vm,
>>>>>>> origin/studio_v2
			F`
      :host {
        display: block;
        min-width: 0;
      }
      .trigger {
        width: 100%;
        height: 30px;
        cursor: pointer;
        text-align: start;
      }
      .trigger .name {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        font-family: var(--code-font-family, monospace);
        font-size: 11px;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .trigger ha-icon,
      .chip ha-icon {
        --mdi-icon-size: 18px;
        width: 18px;
        height: 18px;
      }
      .chips {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      }
      .chip {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        height: 30px;
        padding: 0 2px 0 4px;
        border: 1px solid var(--studio-border);
        border-radius: 7px;
        background: var(--secondary-background-color, #f3f5f6);
      }
      .chip button,
      .add {
        display: grid;
        place-items: center;
        min-width: 18px;
        height: 22px;
        padding: 0 2px;
        border: 0;
        border-radius: 5px;
        background: transparent;
        color: var(--studio-muted);
        font-size: 11px;
      }
      .chip button:hover,
      .add:hover {
        background: var(--studio-accent-soft);
        color: var(--studio-text);
      }
      .chip .icon {
        color: var(--studio-text);
      }
      .add {
        height: 30px;
        min-width: 30px;
        border: 1px dashed var(--studio-border);
        border-radius: 7px;
      }
      .chip button.edge {
        font-size: 9px;
      }
    `
		];
	}
	get isList() {
		return this.field.shape === "icons";
	}
	get icons() {
		return Array.isArray(this.value) ? this.value.map(String) : [];
	}
	change(e) {
		W(this, "primitive-field-change", {
			key: this.field.key,
			value: e
		});
	}
	async loadNames() {
		if (!(this.names.length > 0 || !this.hass)) try {
			let e = await Yf(this.hass);
			this.names = e.names, this.glyphs = e.glyphs;
		} catch {
			this.names = [];
		}
	}
	openAt(e, t) {
		if (this.disabled || Date.now() - this.closedAt < 250) return;
		let n = t.currentTarget;
		n instanceof HTMLElement && (this.open = {
			index: e,
			anchor: n.getBoundingClientRect()
		}, this.loadNames());
	}
	openSingle(e) {
		this.openAt(0, e);
	}
	openNew(e) {
<<<<<<< HEAD
		this.openAt(Vg, e);
=======
		this.openAt(Cg, e);
>>>>>>> origin/studio_v2
	}
	close() {
		this.closedAt = Date.now(), this.open = void 0;
	}
	onIconChange(e) {
<<<<<<< HEAD
		let t = Ng(e.detail.icon), n = this.open?.index ?? 0;
		this.isList ? n === Vg ? this.change([...this.icons, t]) : this.change(this.icons.map((e, r) => r === n ? t : e)) : this.change(t), this.close();
=======
		let t = hg(e.detail.icon), n = this.open?.index ?? 0;
		this.isList ? n === Cg ? this.change([...this.icons, t]) : this.change(this.icons.map((e, r) => r === n ? t : e)) : this.change(t), this.close();
>>>>>>> origin/studio_v2
	}
	removeAt(e) {
		let t = this.icons.filter((t, n) => n !== e);
		t.length > 0 && this.change(t);
	}
	move(e, t) {
		let n = [...this.icons], r = e + t;
		r < 0 || r >= n.length || ([n[e], n[r]] = [n[r], n[e]], this.change(n));
	}
	renderChip(e, t) {
		return I`
      <span class="chip" data-icon=${e}>
        <button
          type="button"
          class="edge"
          aria-label=${i.iconPicker.left}
          .disabled=${this.disabled || t === 0}
          @click=${() => this.move(t, -1)}
        >
          ‹
        </button>
        <button
          type="button"
          class="icon"
          title=${e}
          aria-label=${e}
          .disabled=${this.disabled}
          @click=${(e) => this.openAt(t, e)}
        >
<<<<<<< HEAD
          <ha-icon icon=${`${Bg}${Ng(e)}`}></ha-icon>
=======
          <ha-icon icon=${`${Sg}${hg(e)}`}></ha-icon>
>>>>>>> origin/studio_v2
        </button>
        <button
          type="button"
          class="edge"
          aria-label=${i.iconPicker.right}
          .disabled=${this.disabled || t === this.icons.length - 1}
          @click=${() => this.move(t, 1)}
        >
          ›
        </button>
        <button
          type="button"
          aria-label=${`${i.iconPicker.remove}: ${e}`}
          .disabled=${this.disabled || this.icons.length === 1}
          @click=${() => this.removeAt(t)}
        >
          <ha-icon icon="mdi:close"></ha-icon>
        </button>
      </span>
    `;
	}
	renderList() {
		return I`
      <div class="chips" role="group" aria-label=${this.field.label}>
        ${this.icons.map((e, t) => this.renderChip(e, t))}
        <button
          type="button"
          class="add"
          title=${i.iconPicker.add}
          aria-label=${i.iconPicker.add}
          .disabled=${this.disabled}
          @click=${this.openNew}
        >
          <ha-icon icon="mdi:plus"></ha-icon>
        </button>
      </div>
    `;
	}
	renderSingle() {
<<<<<<< HEAD
		let e = Ng(String(this.value ?? ""));
=======
		let e = hg(String(this.value ?? ""));
>>>>>>> origin/studio_v2
		return I`
      <button
        type="button"
        class="box trigger ${this.disabled ? "disabled" : ""}"
        aria-label=${this.field.label}
        aria-haspopup="dialog"
        @click=${this.openSingle}
      >
        ${e ? I`
<<<<<<< HEAD
                <ha-icon icon=${`${Bg}${e}`}></ha-icon>
=======
                <ha-icon icon=${`${Sg}${e}`}></ha-icon>
>>>>>>> origin/studio_v2
              ` : L}
        <span class="name">${e || i.iconPicker.empty}</span>
      </button>
    `;
	}
	renderPicker() {
		if (!this.open) return L;
		let e = this.isList ? this.icons[this.open.index] ?? "" : String(this.value ?? "");
		return I`
      <ods-popover
        .heading=${this.field.label}
        .anchor=${this.open.anchor}
        .width=${268}
        @popover-close=${this.close}
      >
        <ods-icon-picker
          .hass=${this.hass}
          .icons=${this.names}
          .glyphs=${this.glyphs}
          .value=${e}
          @icon-change=${this.onIconChange}
        ></ods-icon-picker>
      </ods-popover>
    `;
	}
	render() {
		return I`
      <span class="field-label">${this.field.label}</span>
      ${this.isList ? this.renderList() : this.renderSingle()}
      ${this.renderPicker()}
    `;
	}
};
<<<<<<< HEAD
J([B({ attribute: !1 })], Hg.prototype, "hass", void 0), J([B({ attribute: !1 })], Hg.prototype, "field", void 0), J([B({ attribute: !1 })], Hg.prototype, "value", void 0), J([B({ type: Boolean })], Hg.prototype, "disabled", void 0), J([V()], Hg.prototype, "open", void 0), J([V()], Hg.prototype, "names", void 0), J([V()], Hg.prototype, "glyphs", void 0), Hg = J([z("ods-icon-field")], Hg);
//#endregion
//#region src/ods-points-field.ts
var Ug = class extends R {
=======
q([B({ attribute: !1 })], wg.prototype, "hass", void 0), q([B({ attribute: !1 })], wg.prototype, "field", void 0), q([B({ attribute: !1 })], wg.prototype, "value", void 0), q([B({ type: Boolean })], wg.prototype, "disabled", void 0), q([V()], wg.prototype, "open", void 0), q([V()], wg.prototype, "names", void 0), q([V()], wg.prototype, "glyphs", void 0), wg = q([z("ods-icon-field")], wg);
//#endregion
//#region src/ods-points-field.ts
var Tg = class extends R {
>>>>>>> origin/studio_v2
	constructor(...e) {
		super(...e), this.disabled = !1;
	}
	static {
		this.styles = [
<<<<<<< HEAD
			G,
			Cm,
=======
			W,
			vm,
>>>>>>> origin/studio_v2
			F`
      :host {
        display: block;
        min-width: 0;
      }
      .rows {
        display: grid;
        gap: 4px;
      }
      .row {
        display: grid;
        grid-template-columns: 18px 1fr 1fr 24px;
        align-items: center;
        gap: 4px;
      }
      .row .index {
        color: var(--studio-muted);
        font-size: 10px;
        text-align: center;
      }
      .row button,
      .add {
        display: grid;
        place-items: center;
        height: 24px;
        padding: 0;
        border: 0;
        border-radius: 5px;
        background: transparent;
        color: var(--studio-muted);
      }
      .row button:hover:not(:disabled),
      .add:hover:not(:disabled) {
        background: var(--studio-accent-soft);
        color: var(--studio-text);
      }
      .add {
        grid-auto-flow: column;
        gap: 4px;
        width: 100%;
        margin-top: 4px;
        border: 1px dashed var(--studio-border);
        font-size: 11px;
      }
      button:disabled {
        opacity: 0.4;
      }
    `
		];
	}
	get points() {
<<<<<<< HEAD
		return ah(this.value);
=======
		return eh(this.value);
>>>>>>> origin/studio_v2
	}
	change(e) {
		W(this, "primitive-field-change", {
			key: this.field.key,
			value: e
		});
	}
	onCoordinateChange(e, t, n) {
		if (!(n.target instanceof HTMLInputElement)) return;
		let r = Number.parseInt(n.target.value, 10);
		if (Number.isNaN(r)) {
			n.target.value = String(this.points[e][t]);
			return;
		}
<<<<<<< HEAD
		this.change(uh(this.points, e, t, r));
=======
		this.change(ah(this.points, e, t, r));
>>>>>>> origin/studio_v2
	}
	onXChange(e, t) {
		this.onCoordinateChange(e, 0, t);
	}
	onYChange(e, t) {
		this.onCoordinateChange(e, 1, t);
	}
	removeAt(e) {
<<<<<<< HEAD
		this.change(lh(this.points, e));
	}
	add() {
		this.change(ch(this.points));
=======
		this.change(ih(this.points, e));
	}
	add() {
		this.change(rh(this.points));
>>>>>>> origin/studio_v2
	}
	renderCoordinate(e, t, n) {
		return I`
      <label class="box ${this.disabled ? "disabled" : ""}">
        <span class="inner-label">${e}</span>
        <input
          type="number"
          step="1"
          .value=${String(t)}
          .disabled=${this.disabled}
          @change=${n}
        />
      </label>
    `;
	}
	renderRow(e, t) {
		let n = i.pointsField.remove(t + 1);
		return I`
      <div class="row" data-point=${t}>
        <span class="index">${t + 1}</span>
        ${this.renderCoordinate(i.pointsField.x, e[0], (e) => this.onXChange(t, e))}
        ${this.renderCoordinate(i.pointsField.y, e[1], (e) => this.onYChange(t, e))}
        <button
          type="button"
          title=${n}
          aria-label=${n}
<<<<<<< HEAD
          .disabled=${this.disabled || !sh(this.points)}
=======
          .disabled=${this.disabled || !nh(this.points)}
>>>>>>> origin/studio_v2
          @click=${() => this.removeAt(t)}
        >
          <ha-icon icon="mdi:close"></ha-icon>
        </button>
      </div>
    `;
	}
	render() {
		let e = this.points;
		return I`
      <div class="rows" role="group" aria-label=${this.field.label}>
        ${e.map((e, t) => this.renderRow(e, t))}
      </div>
      <button
        type="button"
        class="add"
<<<<<<< HEAD
        .disabled=${this.disabled || !oh(e)}
=======
        .disabled=${this.disabled || !th(e)}
>>>>>>> origin/studio_v2
        @click=${this.add}
      >
        <ha-icon icon="mdi:plus"></ha-icon>
        ${i.pointsField.add}
      </button>
    `;
	}
};
<<<<<<< HEAD
J([B({ attribute: !1 })], Ug.prototype, "field", void 0), J([B({ attribute: !1 })], Ug.prototype, "value", void 0), J([B({ type: Boolean })], Ug.prototype, "disabled", void 0), Ug = J([z("ods-points-field")], Ug);
//#endregion
//#region src/ods-series-field.ts
var Wg = class extends R {
=======
q([B({ attribute: !1 })], Tg.prototype, "field", void 0), q([B({ attribute: !1 })], Tg.prototype, "value", void 0), q([B({ type: Boolean })], Tg.prototype, "disabled", void 0), Tg = q([z("ods-points-field")], Tg);
//#endregion
//#region src/ods-series-field.ts
var Eg = class extends R {
>>>>>>> origin/studio_v2
	constructor(...e) {
		super(...e), this.palette = "bwr", this.disabled = !1;
	}
	static {
		this.styles = [
<<<<<<< HEAD
			G,
			Cm,
=======
			W,
			vm,
>>>>>>> origin/studio_v2
			F`
      :host {
        display: block;
        min-width: 0;
      }
      .series {
        display: grid;
        gap: 6px;
        margin-bottom: 8px;
        padding: 8px;
        border: 1px solid var(--studio-border);
        border-radius: 8px;
        background: var(--secondary-background-color, #f3f5f6);
      }
      .series-header {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 28px;
        align-items: center;
        gap: 6px;
      }
      .series-header ha-entity-picker {
        min-width: 0;
      }
      .series button,
      .add {
        display: grid;
        place-items: center;
        height: 28px;
        padding: 0;
        border: 0;
        border-radius: 6px;
        background: transparent;
        color: var(--studio-muted);
      }
      .series button:hover:not(:disabled),
      .add:hover:not(:disabled) {
        background: var(--studio-accent-soft);
        color: var(--studio-text);
      }
      button:disabled {
        opacity: 0.4;
      }
      .series details > summary {
        cursor: pointer;
        color: var(--studio-muted);
        font-size: 11px;
      }
      .add {
        grid-auto-flow: column;
        gap: 4px;
        width: 100%;
        border: 1px dashed var(--studio-border);
        font-size: 11px;
      }
    `
		];
	}
	get list() {
<<<<<<< HEAD
		return cg(this.value);
=======
		return Wh(this.value);
>>>>>>> origin/studio_v2
	}
	change(e) {
		W(this, "primitive-field-change", {
			key: this.field.key,
			value: e
		});
	}
	onEntityChange(e, t) {
<<<<<<< HEAD
		t.stopPropagation(), this.change(fg(this.list, e, { [ag]: t.detail.value }));
	}
	onSettingsChange(e, t) {
		this.change(fg(this.list, e, t.detail.value));
	}
	removeAt(e) {
		this.change(pg(this.list, e));
	}
	add() {
		this.change([...this.list, lg(this.field)]);
	}
	get settingsSchema() {
		return (this.field.nested ?? []).filter((e) => e.key !== ag).map((e) => ns(e, this.palette));
	}
	get entityDomains() {
		return this.field.nested?.find(({ key: e }) => e === ag)?.domains;
=======
		t.stopPropagation(), this.change(Jh(this.list, e, { [Vh]: t.detail.value }));
	}
	onSettingsChange(e, t) {
		this.change(Jh(this.list, e, t.detail.value));
	}
	removeAt(e) {
		this.change(Yh(this.list, e));
	}
	add() {
		this.change([...this.list, Gh(this.field)]);
	}
	get settingsSchema() {
		return (this.field.nested ?? []).filter((e) => e.key !== Vh).map((e) => ns(e, this.palette));
	}
	get entityDomains() {
		return this.field.nested?.find(({ key: e }) => e === Vh)?.domains;
>>>>>>> origin/studio_v2
	}
	renderSeries(e, t) {
		let n = i.seriesField.remove(t + 1);
		return I`
      <div class="series" data-series=${t}>
        <div class="series-header">
          <ha-entity-picker
            .hass=${this.hass}
            .value=${String(e.entity ?? "")}
            .label=${i.seriesField.entity}
            .includeDomains=${this.entityDomains}
            .disabled=${this.disabled}
            @value-changed=${(e) => this.onEntityChange(t, e)}
          ></ha-entity-picker>
          <button
            type="button"
            title=${n}
            aria-label=${n}
<<<<<<< HEAD
            .disabled=${this.disabled || !dg(this.field, this.list)}
=======
            .disabled=${this.disabled || !qh(this.field, this.list)}
>>>>>>> origin/studio_v2
            @click=${() => this.removeAt(t)}
          >
            <ha-icon icon="mdi:close"></ha-icon>
          </button>
        </div>
        <details>
          <summary>${i.seriesField.settings}</summary>
          <ha-form
            .hass=${this.hass}
            .data=${e}
            .schema=${this.settingsSchema}
            .computeLabel=${(e) => e.label}
            @value-changed=${(e) => this.onSettingsChange(t, e)}
          ></ha-form>
        </details>
      </div>
    `;
	}
	render() {
		let e = this.list;
		return I`
      ${e.map((e, t) => this.renderSeries(e, t))}
      <button
        type="button"
        class="add"
<<<<<<< HEAD
        .disabled=${this.disabled || !ug(this.field, e)}
=======
        .disabled=${this.disabled || !Kh(this.field, e)}
>>>>>>> origin/studio_v2
        @click=${this.add}
      >
        <ha-icon icon="mdi:plus"></ha-icon>
        ${i.seriesField.add}
      </button>
    `;
	}
};
<<<<<<< HEAD
J([B({ attribute: !1 })], Wg.prototype, "hass", void 0), J([B({ attribute: !1 })], Wg.prototype, "field", void 0), J([B({ attribute: !1 })], Wg.prototype, "value", void 0), J([B({ attribute: !1 })], Wg.prototype, "palette", void 0), J([B({ type: Boolean })], Wg.prototype, "disabled", void 0), Wg = J([z("ods-series-field")], Wg);
//#endregion
//#region src/ods-font-sample.ts
var Gg = class extends R {
=======
q([B({ attribute: !1 })], Eg.prototype, "hass", void 0), q([B({ attribute: !1 })], Eg.prototype, "field", void 0), q([B({ attribute: !1 })], Eg.prototype, "value", void 0), q([B({ attribute: !1 })], Eg.prototype, "palette", void 0), q([B({ type: Boolean })], Eg.prototype, "disabled", void 0), Eg = q([z("ods-series-field")], Eg);
//#endregion
//#region src/ods-font-sample.ts
var Dg = class extends R {
>>>>>>> origin/studio_v2
	constructor(...e) {
		super(...e), this.failed = !1;
	}
	static {
		this.styles = F`
    :host {
      display: block;
      min-width: 0;
      color: var(--primary-text-color);
    }
    .sample {
      overflow: hidden;
      font-size: var(--ods-sample-size, 20px);
      line-height: 1.3;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .sample.loading {
      visibility: hidden;
    }
    .none {
      color: var(--studio-muted);
      font-size: 11px;
    }
  `;
	}
	willUpdate(e) {
		(e.has("font") || e.has("hass")) && this.load();
	}
	async load() {
		let { hass: e, font: t } = this;
		if (!e || !t) return;
<<<<<<< HEAD
		let n = await Dg(e, t);
=======
		let n = await lg(e, t);
>>>>>>> origin/studio_v2
		t === this.font && (this.family = n, this.failed = n === void 0);
	}
	render() {
		return this.font ? this.failed ? I`
        <span class="none">${i.settings.fonts.noPreview}</span>
      ` : I`
      <div
        class="sample ${this.family ? "" : "loading"}"
        style=${`font-family: "${this.family ?? "inherit"}"`}
      >
        ${i.settings.fonts.sample}
      </div>
    ` : L;
	}
};
<<<<<<< HEAD
J([B({ attribute: !1 })], Gg.prototype, "hass", void 0), J([B({ attribute: !1 })], Gg.prototype, "font", void 0), J([V()], Gg.prototype, "family", void 0), J([V()], Gg.prototype, "failed", void 0), Gg = J([z("ods-font-sample")], Gg);
//#endregion
//#region src/ods-font-field.ts
var Kg = 400, qg = class extends R {
=======
q([B({ attribute: !1 })], Dg.prototype, "hass", void 0), q([B({ attribute: !1 })], Dg.prototype, "font", void 0), q([V()], Dg.prototype, "family", void 0), q([V()], Dg.prototype, "failed", void 0), Dg = q([z("ods-font-sample")], Dg);
//#endregion
//#region src/ods-font-field.ts
var Og = 400, kg = class extends R {
>>>>>>> origin/studio_v2
	constructor(...e) {
		super(...e), this.disabled = !1, this.fonts = [], this.loaded = !1, this.closedAt = 0;
	}
	static {
		this.styles = [
<<<<<<< HEAD
			G,
			Cm,
=======
			W,
			vm,
>>>>>>> origin/studio_v2
			F`
      :host {
        display: block;
        min-width: 0;
      }
      .trigger {
        width: 100%;
        height: 30px;
        cursor: pointer;
        text-align: start;
      }
      .option ods-font-sample {
        --ods-sample-size: 18px;
      }
      .trigger .name {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        font-size: 11px;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .trigger .name.missing {
        color: var(--error-color, #db4437);
      }
      .list {
        display: grid;
        max-height: 320px;
        margin: 0;
        padding: 0;
        overflow: auto;
        list-style: none;
      }
      .option {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr);
        align-items: center;
        gap: 10px;
        width: 100%;
        min-height: 40px;
        padding: 3px 8px;
        border: 0;
        border-radius: 7px;
        background: transparent;
        color: var(--studio-text);
        text-align: start;
      }
      .option:hover,
      .option:focus-visible {
        background: var(--studio-accent-soft);
        outline: 0;
      }
      .option[aria-selected="true"] {
        background: var(--studio-accent-soft);
        box-shadow: inset 3px 0 0 var(--studio-accent);
      }
      .option .family {
        display: block;
        overflow: hidden;
        font-size: 12px;
        font-weight: 600;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .option .style {
        display: block;
        color: var(--studio-muted);
        font-size: 10px;
      }
      .message {
        padding: 10px;
        color: var(--studio-muted);
        font-size: 12px;
      }
    `
		];
	}
	connectedCallback() {
		super.connectedCallback(), this.loadList();
	}
	willUpdate(e) {
		e.has("hass") && !this.loaded && this.loadList();
	}
	get chosen() {
		return String(this.value ?? "");
	}
	async loadList() {
		if (this.hass) {
			try {
				this.fonts = await ep(this.hass);
			} catch {
				this.fonts = [];
			}
			this.loaded = !0;
		}
	}
	open(e) {
		if (this.disabled || Date.now() - this.closedAt < 250) return;
		let t = e.currentTarget;
		t instanceof HTMLElement && (this.anchor = t.getBoundingClientRect(), this.loadList());
	}
	close() {
		this.closedAt = Date.now(), this.anchor = void 0;
	}
	choose(e) {
		W(this, "primitive-field-change", {
			key: this.field.key,
			value: e.name
		}), this.close();
	}
	renderCurrent() {
		let e = rp(this.fonts, this.chosen);
		if (e) return I`
        <span class="name">${np(e)}</span>
      `;
		let t = this.loaded && this.chosen !== "", n = t ? i.fontField.missing(this.chosen) : this.chosen || i.fontField.choose;
		return I`
      <span class="name ${t ? "missing" : ""}">${n}</span>
    `;
	}
	renderOption(e) {
		let t = e.name === this.chosen;
		return I`
      <li>
        <button
          type="button"
          role="option"
          class="option"
          data-font=${e.name}
          aria-selected=${t ? "true" : "false"}
          @click=${() => this.choose(e)}
        >
          <span>
            <span class="family">${e.family}</span>
            <span class="style">${e.style}</span>
          </span>
          <ods-font-sample .hass=${this.hass} .font=${e}></ods-font-sample>
        </button>
      </li>
    `;
	}
	renderList() {
		return this.loaded ? I`
      <ul class="list" role="listbox" aria-label=${this.field.label}>
        ${this.fonts.map((e) => this.renderOption(e))}
      </ul>
    ` : I`
        <p class="message">${i.fontField.loading}</p>
      `;
	}
	renderPopover() {
		return this.anchor ? I`
      <ods-popover
        .heading=${this.field.label}
        .anchor=${this.anchor}
<<<<<<< HEAD
        .width=${Kg}
=======
        .width=${Og}
>>>>>>> origin/studio_v2
        @popover-close=${this.close}
      >
        ${this.renderList()}
      </ods-popover>
    ` : L;
	}
	render() {
		return I`
      <span class="field-label">${this.field.label}</span>
      <button
        type="button"
        class="box trigger ${this.disabled ? "disabled" : ""}"
        aria-label=${this.field.label}
        aria-haspopup="listbox"
        .disabled=${this.disabled}
        @click=${this.open}
      >
        ${this.renderCurrent()}
        <ha-icon icon="mdi:chevron-down"></ha-icon>
      </button>
      ${this.renderPopover()}
    `;
	}
};
<<<<<<< HEAD
J([B({ attribute: !1 })], qg.prototype, "hass", void 0), J([B({ attribute: !1 })], qg.prototype, "field", void 0), J([B({ attribute: !1 })], qg.prototype, "value", void 0), J([B({ type: Boolean })], qg.prototype, "disabled", void 0), J([V()], qg.prototype, "fonts", void 0), J([V()], qg.prototype, "loaded", void 0), J([V()], qg.prototype, "anchor", void 0), qg = J([z("ods-font-field")], qg);
//#endregion
//#region src/ranges.ts
var Jg = 12, Yg = [
=======
q([B({ attribute: !1 })], kg.prototype, "hass", void 0), q([B({ attribute: !1 })], kg.prototype, "field", void 0), q([B({ attribute: !1 })], kg.prototype, "value", void 0), q([B({ type: Boolean })], kg.prototype, "disabled", void 0), q([V()], kg.prototype, "fonts", void 0), q([V()], kg.prototype, "loaded", void 0), q([V()], kg.prototype, "anchor", void 0), kg = q([z("ods-font-field")], kg);
//#endregion
//#region src/ranges.ts
var Ag = 12, jg = [
>>>>>>> origin/studio_v2
	"green",
	"yellow",
	"orange",
	"red",
	"blue",
	"black"
<<<<<<< HEAD
], Xg = (e) => typeof e == "object" && !!e && !Array.isArray(e), Zg = (e) => Array.isArray(e) ? e.filter(Xg).map((e) => ({
	from: typeof e.from == "number" ? e.from : null,
	color: typeof e.color == "string" ? e.color : "black"
})) : [], Qg = (e, t) => {
	let n = So[e], r = new Set(t.map((e) => e.color));
	return Yg.find((e) => n.includes(e) && !r.has(e)) || (n.find((e) => !r.has(e)) ?? n[0] ?? "black");
}, $g = (e, t) => ({
	from: null,
	color: Qg(e, t)
}), e_ = (e, t) => t.length < (typeof e.max == "number" ? e.max : Jg), t_ = (e, t, n) => e.map((e, r) => r === t ? {
	...e,
	...n
} : e), n_ = (e, t) => e.filter((e, n) => n !== t), r_ = (e, t) => e[t].from === null && e.findIndex((e) => e.from === null) !== t, i_ = () => ({
=======
], Mg = (e) => typeof e == "object" && !!e && !Array.isArray(e), Ng = (e) => Array.isArray(e) ? e.filter(Mg).map((e) => ({
	from: typeof e.from == "number" ? e.from : null,
	color: typeof e.color == "string" ? e.color : "black"
})) : [], Pg = (e, t) => {
	let n = So[e], r = new Set(t.map((e) => e.color));
	return jg.find((e) => n.includes(e) && !r.has(e)) || (n.find((e) => !r.has(e)) ?? n[0] ?? "black");
}, Fg = (e, t) => ({
	from: null,
	color: Pg(e, t)
}), Ig = (e, t) => t.length < (typeof e.max == "number" ? e.max : Ag), Lg = (e, t, n) => e.map((e, r) => r === t ? {
	...e,
	...n
} : e), Rg = (e, t) => e.filter((e, n) => n !== t), zg = (e, t) => e[t].from === null && e.findIndex((e) => e.from === null) !== t, Bg = () => ({
>>>>>>> origin/studio_v2
	key: "from",
	label: i.rangesField.from,
	shape: "number",
	section: "appearance",
	decimal: !0,
	optional: !0
<<<<<<< HEAD
}), a_ = () => ({
=======
}), Vg = () => ({
>>>>>>> origin/studio_v2
	key: "color",
	label: i.rangesField.color,
	shape: "color",
	section: "appearance"
<<<<<<< HEAD
}), o_ = class extends R {
=======
}), Hg = class extends R {
>>>>>>> origin/studio_v2
	constructor(...e) {
		super(...e), this.palette = "bwr", this.disabled = !1;
	}
	static {
		this.styles = [
<<<<<<< HEAD
			G,
			Cm,
=======
			W,
			vm,
>>>>>>> origin/studio_v2
			F`
      :host {
        display: block;
        min-width: 0;
      }
      .range {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 28px;
        align-items: center;
        gap: 6px;
        margin-bottom: 6px;
      }
      .range.idle {
        opacity: 0.55;
      }
      .range button,
      .add {
        display: grid;
        place-items: center;
        height: 28px;
        padding: 0;
        border: 0;
        border-radius: 6px;
        background: transparent;
        color: var(--studio-muted);
      }
      .range button:hover:not(:disabled),
      .add:hover:not(:disabled) {
        background: var(--studio-accent-soft);
        color: var(--studio-text);
      }
      button:disabled {
        opacity: 0.4;
      }
      .add {
        grid-auto-flow: column;
        gap: 4px;
        width: 100%;
        border: 1px dashed var(--studio-border);
        font-size: 11px;
      }
      .hint {
        margin: 0 0 6px;
        color: var(--studio-muted);
        font-size: 11px;
      }
    `
		];
	}
	get list() {
<<<<<<< HEAD
		return Zg(this.value);
=======
		return Ng(this.value);
>>>>>>> origin/studio_v2
	}
	change(e) {
		W(this, "primitive-field-change", {
			key: this.field.key,
			value: e
		});
	}
	onRangeChange(e, t) {
		t.stopPropagation();
		let { key: n, value: r } = t.detail;
<<<<<<< HEAD
		this.change(t_(this.list, e, { [n]: r }));
	}
	removeAt(e) {
		this.change(n_(this.list, e));
	}
	add() {
		this.change([...this.list, $g(this.palette, this.list)]);
=======
		this.change(Lg(this.list, e, { [n]: r }));
	}
	removeAt(e) {
		this.change(Rg(this.list, e));
	}
	add() {
		this.change([...this.list, Fg(this.palette, this.list)]);
>>>>>>> origin/studio_v2
	}
	renderRange(e, t) {
		let n = i.rangesField.remove(t + 1);
		return I`
      <div
<<<<<<< HEAD
        class=${r_(this.list, t) ? "range idle" : "range"}
        data-range=${t}
      >
        <ods-value-field
          .field=${i_()}
=======
        class=${zg(this.list, t) ? "range idle" : "range"}
        data-range=${t}
      >
        <ods-value-field
          .field=${Bg()}
>>>>>>> origin/studio_v2
          .value=${e.from}
          .palette=${this.palette}
          .disabled=${this.disabled}
          @primitive-field-change=${(e) => this.onRangeChange(t, e)}
        ></ods-value-field>
        <ods-value-field
<<<<<<< HEAD
          .field=${a_()}
=======
          .field=${Vg()}
>>>>>>> origin/studio_v2
          compact
          .value=${e.color}
          .palette=${this.palette}
          .disabled=${this.disabled}
          @primitive-field-change=${(e) => this.onRangeChange(t, e)}
        ></ods-value-field>
        <button
          type="button"
          title=${n}
          aria-label=${n}
          .disabled=${this.disabled}
          @click=${() => this.removeAt(t)}
        >
          <ha-icon icon="mdi:close"></ha-icon>
        </button>
      </div>
    `;
	}
	render() {
		let e = this.list;
		return I`
      <p class="hint">${i.rangesField.hint}</p>
      ${e.map((e, t) => this.renderRange(e, t))}
      <button
        type="button"
        class="add"
<<<<<<< HEAD
        .disabled=${this.disabled || !e_(this.field, e)}
=======
        .disabled=${this.disabled || !Ig(this.field, e)}
>>>>>>> origin/studio_v2
        @click=${this.add}
      >
        <ha-icon icon="mdi:plus"></ha-icon>
        ${i.rangesField.add}
      </button>
    `;
	}
};
<<<<<<< HEAD
J([B({ attribute: !1 })], o_.prototype, "hass", void 0), J([B({ attribute: !1 })], o_.prototype, "field", void 0), J([B({ attribute: !1 })], o_.prototype, "value", void 0), J([B({ attribute: !1 })], o_.prototype, "palette", void 0), J([B({ type: Boolean })], o_.prototype, "disabled", void 0), o_ = J([z("ods-ranges-field")], o_);
//#endregion
//#region src/image-source.ts
var s_ = /^(camera|image)\.[a-z0-9_]+$/, c_ = /^media-source:\/\/media_source\/([^/]+)\/(.+)$/, l_ = "media-source://", u_ = (e) => s_.test(e) ? "entity" : /^https?:\/\//.test(e) || e.startsWith("data:") ? "web" : e.startsWith("/local/") || e.startsWith("/media/") || e.startsWith(l_) ? "file" : "other", d_ = (e) => {
	let t = c_.exec(e);
	return t ? `/media/${t[1]}/${decodeURIComponent(t[2])}` : e.startsWith(l_) ? e : void 0;
}, f_ = class extends R {
=======
q([B({ attribute: !1 })], Hg.prototype, "hass", void 0), q([B({ attribute: !1 })], Hg.prototype, "field", void 0), q([B({ attribute: !1 })], Hg.prototype, "value", void 0), q([B({ attribute: !1 })], Hg.prototype, "palette", void 0), q([B({ type: Boolean })], Hg.prototype, "disabled", void 0), Hg = q([z("ods-ranges-field")], Hg);
//#endregion
//#region src/image-source.ts
var Ug = /^(camera|image)\.[a-z0-9_]+$/, Wg = /^media-source:\/\/media_source\/([^/]+)\/(.+)$/, Gg = "media-source://", Kg = (e) => Ug.test(e) ? "entity" : /^https?:\/\//.test(e) || e.startsWith("data:") ? "web" : e.startsWith("/local/") || e.startsWith("/media/") || e.startsWith(Gg) ? "file" : "other", qg = (e) => {
	let t = Wg.exec(e);
	return t ? `/media/${t[1]}/${decodeURIComponent(t[2])}` : e.startsWith(Gg) ? e : void 0;
}, Jg = class extends R {
>>>>>>> origin/studio_v2
	constructor(...e) {
		super(...e), this.value = "";
	}
	static {
		this.styles = [
<<<<<<< HEAD
			G,
			Cm,
=======
			W,
			vm,
>>>>>>> origin/studio_v2
			F`
      :host {
        display: grid;
        gap: 10px;
      }
      .hint {
        margin: 0;
        color: var(--studio-muted);
        font-size: 10px;
        line-height: 1.4;
      }
    `
		];
	}
	choose(e) {
		W(this, "image-change", { image: e });
	}
	onAddress(e) {
		e.target instanceof HTMLInputElement && this.choose(e.target.value.trim());
	}
	onMedia(e) {
		e.stopPropagation();
<<<<<<< HEAD
		let t = e.detail.value.media, n = d_(typeof t == "object" && t && "media_content_id" in t ? String(t.media_content_id) : String(t ?? ""));
=======
		let t = e.detail.value.media, n = qg(typeof t == "object" && t && "media_content_id" in t ? String(t.media_content_id) : String(t ?? ""));
>>>>>>> origin/studio_v2
		n && this.choose(n);
	}
	onEntity(e) {
		e.stopPropagation();
		let t = e.detail.value.entity;
		typeof t == "string" && t !== "" && this.choose(t);
	}
	renderForm(e, t, n, r) {
		return I`
      <ha-form
        .hass=${this.hass}
        .data=${{ [e]: "" }}
        .schema=${[{
			name: e,
			label: t,
			selector: n
		}]}
        .computeLabel=${(e) => e.label}
        @value-changed=${r}
      ></ha-form>
    `;
	}
	render() {
<<<<<<< HEAD
		let e = u_(this.value);
=======
		let e = Kg(this.value);
>>>>>>> origin/studio_v2
		return I`
      <label>
        <span class="field-label">${i.imagePicker.address}</span>
        <span class="box">
          <input
            class="mono"
            type="text"
            aria-label=${i.imagePicker.address}
            .value=${this.value}
            @change=${this.onAddress}
          />
        </span>
      </label>
      ${this.renderForm("media", i.imagePicker.media, { media: { accept: ["image/*"] } }, this.onMedia)}
      ${this.renderForm("entity", i.imagePicker.entity, { entity: { domain: ["camera", "image"] } }, this.onEntity)}
      <p class="hint">
        ${e === "other" && this.value ? i.imagePicker.unsupported : i.imagePicker.hint}
      </p>
    `;
	}
};
<<<<<<< HEAD
J([B({ attribute: !1 })], f_.prototype, "hass", void 0), J([B()], f_.prototype, "value", void 0), f_ = J([z("ods-image-picker")], f_);
//#endregion
//#region src/ods-image-field.ts
var p_ = {
=======
q([B({ attribute: !1 })], Jg.prototype, "hass", void 0), q([B()], Jg.prototype, "value", void 0), Jg = q([z("ods-image-picker")], Jg);
//#endregion
//#region src/ods-image-field.ts
var Yg = {
>>>>>>> origin/studio_v2
	entity: "mdi:cctv",
	web: "mdi:web",
	file: "mdi:file-image-outline",
	other: "mdi:image-off-outline"
<<<<<<< HEAD
}, m_ = class extends R {
=======
}, Xg = class extends R {
>>>>>>> origin/studio_v2
	constructor(...e) {
		super(...e), this.value = "", this.disabled = !1, this.closedAt = 0;
	}
	static {
		this.styles = [
<<<<<<< HEAD
			G,
			Cm,
=======
			W,
			vm,
>>>>>>> origin/studio_v2
			F`
      :host {
        display: block;
        min-width: 0;
      }
      .trigger {
        width: 100%;
        height: 30px;
        cursor: pointer;
        text-align: start;
      }
      .trigger .name {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        font-family: var(--code-font-family, monospace);
        font-size: 11px;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .trigger ha-icon {
        --mdi-icon-size: 18px;
        width: 18px;
        height: 18px;
        color: var(--studio-muted);
      }
    `
		];
	}
	openPicker(e) {
		if (this.disabled || Date.now() - this.closedAt < 250) return;
		let t = e.currentTarget;
		t instanceof HTMLElement && (this.anchor = t.getBoundingClientRect());
	}
	close() {
		this.closedAt = Date.now(), this.anchor = void 0;
	}
	onImageChange(e) {
		W(this, "primitive-field-change", {
			key: this.field.key,
			value: e.detail.image
		}), this.close();
	}
	renderPicker() {
		return this.anchor ? I`
      <ods-popover
        .heading=${this.field.label}
        .anchor=${this.anchor}
        .width=${288}
        @popover-close=${this.close}
      >
        <ods-image-picker
          .hass=${this.hass}
          .value=${this.value}
          @image-change=${this.onImageChange}
        ></ods-image-picker>
      </ods-popover>
    ` : L;
	}
	render() {
<<<<<<< HEAD
		let e = u_(this.value);
=======
		let e = Kg(this.value);
>>>>>>> origin/studio_v2
		return I`
      <span class="field-label">${this.field.label}</span>
      <button
        type="button"
        class="box trigger ${this.disabled ? "disabled" : ""}"
        aria-label=${this.field.label}
        aria-haspopup="dialog"
        title=${this.value}
        @click=${this.openPicker}
      >
<<<<<<< HEAD
        <ha-icon icon=${p_[e]}></ha-icon>
=======
        <ha-icon icon=${Yg[e]}></ha-icon>
>>>>>>> origin/studio_v2
        <span class="name">${this.value || i.imagePicker.empty}</span>
      </button>
      ${this.renderPicker()}
    `;
	}
};
<<<<<<< HEAD
J([B({ attribute: !1 })], m_.prototype, "hass", void 0), J([B({ attribute: !1 })], m_.prototype, "field", void 0), J([B()], m_.prototype, "value", void 0), J([B({ type: Boolean })], m_.prototype, "disabled", void 0), J([V()], m_.prototype, "anchor", void 0), m_ = J([z("ods-image-field")], m_);
//#endregion
//#region src/ods-value-field.ts
var h_ = 4, g_ = "lt", __ = class extends R {
=======
q([B({ attribute: !1 })], Xg.prototype, "hass", void 0), q([B({ attribute: !1 })], Xg.prototype, "field", void 0), q([B()], Xg.prototype, "value", void 0), q([B({ type: Boolean })], Xg.prototype, "disabled", void 0), q([V()], Xg.prototype, "anchor", void 0), Xg = q([z("ods-image-field")], Xg);
//#endregion
//#region src/ods-value-field.ts
var Zg = 4, Qg = "lt", $g = class extends R {
>>>>>>> origin/studio_v2
	constructor(...e) {
		super(...e), this.palette = "bw", this.display = {
			width: 800,
			height: 480
		}, this.disabled = !1, this.compact = !1, this.closedAt = 0;
	}
	static {
		this.styles = [
<<<<<<< HEAD
			G,
			Cm,
=======
			W,
			vm,
>>>>>>> origin/studio_v2
			F`
      :host {
        display: block;
        min-width: 0;
      }
      .picker-trigger {
        width: 100%;
        cursor: pointer;
        text-align: start;
      }
      .picker-trigger.color {
        height: 30px;
      }
      /* Beside a 28 px number box, as in a row of ranges, the color is as tall. */
      :host([compact]) .picker-trigger.color {
        height: 28px;
      }
      .picker-trigger .value {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        font-family: var(--code-font-family, monospace);
        font-size: 11px;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .swatch {
        flex: none;
        width: 18px;
        height: 18px;
        border: 1px solid var(--studio-border);
        border-radius: 5px;
      }
      .swatch.none {
        background: repeating-conic-gradient(#bbb 0 25%, #fff 0 50%) 0 0 / 8px
          8px;
      }
      .clear {
        display: grid;
        flex: none;
        place-items: center;
        width: 14px;
        height: 14px;
        padding: 0;
        border: 0;
        border-radius: 4px;
        background: transparent;
        color: var(--studio-muted);
      }
      .clear:hover {
        background: var(--studio-accent-soft);
        color: var(--studio-text);
      }
      .anchor-mark {
        display: inline-grid;
        grid-template-columns: repeat(3, 4px);
        gap: 2px;
      }
      .anchor-mark i {
        width: 4px;
        height: 4px;
        border-radius: 50%;
        background: var(--studio-border);
      }
      .anchor-mark i.on {
        background: var(--primary-color);
      }
      .switch-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        min-height: 28px;
        font-size: 11px;
        font-weight: 500;
      }
      .chips {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      }
      .chips button {
        height: 24px;
        padding: 0 8px;
        border: 1px solid var(--studio-border);
        border-radius: 6px;
        background: transparent;
        font-size: 11px;
      }
      .chips button[aria-pressed="true"] {
        border-color: var(--primary-color);
        background: var(--primary-color);
        color: var(--text-primary-color, #fff);
      }
    `
		];
	}
	change(e) {
		W(this, "primitive-field-change", {
			key: this.field.key,
			value: e
		});
	}
	openPicker(e, t) {
		if (this.disabled || Date.now() - this.closedAt < 250) return;
		let n = t.currentTarget;
		n instanceof HTMLElement && (this.picker = {
			kind: e,
			anchor: n.getBoundingClientRect()
		});
	}
	closePicker() {
		this.closedAt = Date.now(), this.picker = void 0;
	}
	onAnchorChange(e) {
		this.change(e.detail.anchor), this.closePicker();
	}
	onColorChange(e) {
		this.change(e.detail.color), this.closePicker();
	}
	openColorPicker(e) {
		this.openPicker("color", e);
	}
	openAnchorPicker(e) {
		this.openPicker("anchor", e);
	}
	clearColor(e) {
		e.stopPropagation(), this.change(null);
	}
	onNumberChange(e) {
		e.stopPropagation();
		let t = e.detail.value.trim();
		if (t === "") {
			this.change(this.field.optional ? null : this.field.default);
			return;
		}
		let n = tt(this.field.min, this.display, -Infinity), r = tt(this.field.max, this.display, Infinity), i = Number(t), a = this.field.decimal ? i : Math.round(i);
		this.change(Math.min(r, Math.max(n, a)));
	}
	onTextChange(e) {
		let t = e.target;
		(t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement) && this.change(t.value);
	}
	onSwitchChange(e) {
		e.target instanceof HTMLInputElement && this.change(e.target.checked);
	}
	toggleFlag(e) {
		let t = new Set(String(this.value ?? "").split(",").filter((e) => e !== ""));
		t.has(e) ? t.delete(e) : t.add(e);
		let n = (this.field.options ?? []).filter((e) => t.has(e));
		this.change(n.length > 0 ? n.join(",") : null);
	}
	onFormChange(e) {
		e.stopPropagation();
		let t = Ro(this.field, e.detail.value[this.field.key]);
		t !== jo && this.change(t);
	}
	renderNumber() {
		let { label: e, unit: t, key: n } = this.field, r = this.value === null || this.value === void 0;
		return I`
      <ods-property-field
        .label=${e}
        .fieldKey=${`value-${n}`}
        .unit=${t ?? ""}
        .placeholder=${this.field.placeholder ?? ""}
        .value=${r ? null : Number(this.value)}
        .min=${tt(this.field.min, this.display, -Infinity)}
        .max=${tt(this.field.max, this.display, Infinity)}
        .disabled=${this.disabled}
        @field-change=${this.onNumberChange}
      ></ods-property-field>
    `;
	}
	renderBoolean() {
		return I`
      <label class="switch-row">
        <span>${this.field.label}</span>
        <input
          type="checkbox"
          role="switch"
          aria-checked=${this.value ? "true" : "false"}
          aria-label=${this.field.label}
          .checked=${!!this.value}
          .disabled=${this.disabled}
          @change=${this.onSwitchChange}
        />
      </label>
    `;
	}
	optionLabel(e) {
		return this.field.optionLabels?.[e] ?? e;
	}
	renderSegmented(e) {
		return I`
      <div class="segmented" role="group" aria-label=${this.field.label}>
        ${e.map((e) => I`
            <button
              type="button"
              aria-pressed=${this.value === e ? "true" : "false"}
              .disabled=${this.disabled}
              @click=${() => this.change(e)}
            >
              ${this.optionLabel(e)}
            </button>
          `)}
      </div>
    `;
	}
	renderSelect(e, t = !1) {
		let n = String(this.value ?? ""), r = t && !e.includes(n) ? [...e, n] : e;
		return I`
      <div class="box ${this.disabled ? "disabled" : ""}">
        <select
          aria-label=${this.field.label}
          .disabled=${this.disabled}
          @change=${this.onTextChange}
        >
          ${r.map((e) => I`
              <option value=${e} ?selected=${e === n}>
                ${this.optionLabel(e)}
              </option>
            `)}
        </select>
      </div>
    `;
	}
	renderAnchorMark(e) {
		return I`
      <span class="anchor-mark">
<<<<<<< HEAD
        ${hg.map((t) => I`
=======
        ${Zh.map((t) => I`
>>>>>>> origin/studio_v2
            <i class=${t === e ? "on" : ""}></i>
          `)}
      </span>
    `;
	}
	renderAnchor() {
<<<<<<< HEAD
		let e = String(this.value ?? "") || g_, t = gg(e) ? i.anchors[e] : e;
=======
		let e = String(this.value ?? "") || Qg, t = Qh(e) ? i.anchors[e] : e;
>>>>>>> origin/studio_v2
		return I`
      <button
        type="button"
        class="box picker-trigger ${this.disabled ? "disabled" : ""}"
        aria-label=${this.field.label}
        aria-haspopup="dialog"
        data-value-field=${this.field.key}
        @click=${this.openAnchorPicker}
      >
        ${this.renderAnchorMark(e)}
        <span class="value">${e || "—"} · ${t}</span>
      </button>
    `;
	}
	renderEnum() {
		let e = this.field.options ?? [];
<<<<<<< HEAD
		return this.field.key === "anchor" ? this.renderAnchor() : e.length <= h_ && e.every((e) => this.optionLabel(e).length <= 10) ? this.renderSegmented(e) : this.renderSelect(e);
=======
		return this.field.key === "anchor" ? this.renderAnchor() : e.length <= Zg && e.every((e) => this.optionLabel(e).length <= 10) ? this.renderSegmented(e) : this.renderSelect(e);
>>>>>>> origin/studio_v2
	}
	colorName() {
		let e = String(this.value ?? "");
		return Do(Co[this.palette].find((t) => t.value === e)?.id ?? e);
	}
	renderColor() {
		let e = this.value === null || this.value === void 0 ? "" : String(this.value), t = e ? Eo(e, this.palette) : void 0, n = this.field.nullable && e !== "" && !this.disabled;
		return I`
      <div
        class="box picker-trigger color ${this.disabled ? "disabled" : ""}"
        role="button"
        tabindex="0"
        aria-label=${this.field.label}
        aria-haspopup="dialog"
        data-value-field=${this.field.key}
        @click=${this.openColorPicker}
        @keydown=${this.onTriggerKey}
      >
        <span
          class="swatch ${t ? "" : "none"}"
          style=${t ? `background:${t}` : ""}
        ></span>
        <span class="value">
          ${e ? this.colorName() : this.field.emptyLabel ?? i.colors.none}
        </span>
        ${n ? I`
                <button
                  type="button"
                  class="clear"
                  aria-label=${i.colors.clear}
                  @click=${this.clearColor}
                >
                  <ha-icon icon="mdi:close"></ha-icon>
                </button>
              ` : L}
      </div>
    `;
	}
	onTriggerKey(e) {
		(e.key === "Enter" || e.key === " ") && (e.preventDefault(), this.openColorPicker(e));
	}
	renderText() {
		return this.field.shape === "text" ? I`
        <textarea
          class="compact"
          rows="3"
          aria-label=${this.field.label}
          .value=${String(this.value ?? "")}
          .disabled=${this.disabled}
          @change=${this.onTextChange}
        ></textarea>
      ` : I`
      <div class="box ${this.disabled ? "disabled" : ""}">
        <input
          type="text"
          aria-label=${this.field.label}
          .value=${String(this.value ?? "")}
          .disabled=${this.disabled}
          @change=${this.onTextChange}
        />
      </div>
    `;
	}
	renderPoints() {
		return I`
      <ods-points-field
        .field=${this.field}
        .value=${this.value}
        .disabled=${this.disabled}
      ></ods-points-field>
    `;
	}
	renderIcon() {
		return I`
      <ods-icon-field
        .hass=${this.hass}
        .field=${this.field}
        .value=${this.value}
        .disabled=${this.disabled}
      ></ods-icon-field>
    `;
	}
	renderImage() {
		return I`
      <ods-image-field
        .hass=${this.hass}
        .field=${this.field}
        .value=${String(this.value ?? "")}
        .disabled=${this.disabled}
      ></ods-image-field>
    `;
	}
	renderFlags() {
		let e = new Set(String(this.value ?? "").split(","));
		return I`
      <div class="chips" role="group" aria-label=${this.field.label}>
        ${(this.field.options ?? []).map((t) => I`
            <button
              type="button"
              aria-pressed=${e.has(t) ? "true" : "false"}
              .disabled=${this.disabled}
              @click=${() => this.toggleFlag(t)}
            >
              ${t.replaceAll("_", " ")}
            </button>
          `)}
      </div>
    `;
	}
	renderSeries() {
		return I`
      <ods-series-field
        .hass=${this.hass}
        .field=${this.field}
        .value=${this.value}
        .palette=${this.palette}
        .disabled=${this.disabled}
      ></ods-series-field>
    `;
	}
	renderFont() {
		return I`
      <ods-font-field
        .hass=${this.hass}
        .field=${this.field}
        .value=${this.value}
        .disabled=${this.disabled}
      ></ods-font-field>
    `;
	}
	renderRanges() {
		return I`
      <ods-ranges-field
        .hass=${this.hass}
        .field=${this.field}
        .value=${this.value}
        .palette=${this.palette}
        .disabled=${this.disabled}
      ></ods-ranges-field>
    `;
	}
	renderNested() {
<<<<<<< HEAD
		return og(this.field) ? this.renderSeries() : I`
=======
		return Hh(this.field) ? this.renderSeries() : I`
>>>>>>> origin/studio_v2
      <ha-form
        .hass=${this.hass}
        .data=${{ [this.field.key]: Lo(this.field, this.value) }}
        .schema=${[ns(this.field, this.palette)]}
        .computeLabel=${(e) => e.label}
        @value-changed=${this.onFormChange}
      ></ha-form>
    `;
	}
	isLabelledInside() {
<<<<<<< HEAD
		return this.compact || this.field.shape === "icon" || this.field.shape === "icons" || this.field.shape === "font" || this.field.shape === "image" || this.field.shape === "number" || this.field.shape === "coordinate" || this.field.shape === "boolean" || this.field.shape === "object" || this.field.shape === "objects" && !og(this.field);
=======
		return this.compact || this.field.shape === "icon" || this.field.shape === "icons" || this.field.shape === "font" || this.field.shape === "image" || this.field.shape === "number" || this.field.shape === "coordinate" || this.field.shape === "boolean" || this.field.shape === "object" || this.field.shape === "objects" && !Hh(this.field);
>>>>>>> origin/studio_v2
	}
	renderControl() {
		switch (this.field.shape) {
			case "number":
			case "coordinate": return this.renderNumber();
			case "boolean": return this.renderBoolean();
			case "enum": return this.renderEnum();
			case "color": return this.renderColor();
			case "font": return this.renderFont();
			case "flags": return this.renderFlags();
			case "icon":
			case "icons": return this.renderIcon();
			case "image": return this.renderImage();
			case "points": return this.renderPoints();
			case "ranges": return this.renderRanges();
			case "object":
			case "objects": return this.renderNested();
			default: return this.renderText();
		}
	}
	renderPicker() {
		let e = this.picker;
		if (!e) return L;
		let t = e.kind === "color";
		return I`
      <ods-popover
        .heading=${this.field.label}
        .anchor=${e.anchor}
        .width=${t ? 232 : 96}
        @popover-close=${this.closePicker}
      >
        ${t ? I`
                <ods-color-picker
                  .palette=${this.palette}
                  .value=${String(this.value ?? "")}
                  .nullable=${!!this.field.nullable}
                  @color-change=${this.onColorChange}
                ></ods-color-picker>
              ` : I`
                <ods-anchor-picker
<<<<<<< HEAD
                  .value=${String(this.value ?? "") || g_}
=======
                  .value=${String(this.value ?? "") || Qg}
>>>>>>> origin/studio_v2
                  @anchor-change=${this.onAnchorChange}
                ></ods-anchor-picker>
              `}
      </ods-popover>
    `;
	}
	render() {
		return I`
      ${this.isLabelledInside() ? L : I`
          <span class="field-label">${this.field.label}</span>
        `} ${this.renderControl()} ${this.renderPicker()}
    `;
	}
};
<<<<<<< HEAD
J([B({ attribute: !1 })], __.prototype, "hass", void 0), J([B({ attribute: !1 })], __.prototype, "field", void 0), J([B({ attribute: !1 })], __.prototype, "value", void 0), J([B()], __.prototype, "palette", void 0), J([B({ attribute: !1 })], __.prototype, "display", void 0), J([B({ type: Boolean })], __.prototype, "disabled", void 0), J([B({ type: Boolean })], __.prototype, "compact", void 0), J([V()], __.prototype, "picker", void 0), __ = J([z("ods-value-field")], __);
=======
q([B({ attribute: !1 })], $g.prototype, "hass", void 0), q([B({ attribute: !1 })], $g.prototype, "field", void 0), q([B({ attribute: !1 })], $g.prototype, "value", void 0), q([B()], $g.prototype, "palette", void 0), q([B({ attribute: !1 })], $g.prototype, "display", void 0), q([B({ type: Boolean })], $g.prototype, "disabled", void 0), q([B({ type: Boolean })], $g.prototype, "compact", void 0), q([V()], $g.prototype, "picker", void 0), $g = q([z("ods-value-field")], $g);
>>>>>>> origin/studio_v2
//#endregion
//#region src/ods-import-dialog.ts
var X = class extends R {
	constructor(...e) {
<<<<<<< HEAD
		super(...e), this.colors = [], this.busy = !1, this.adjusted = !1, this.mapping = {}, this.leftOut = /* @__PURE__ */ new Set(), this.chosenEntities = {}, this.chosenSlots = {}, this.step = "report", this.modal = new jh(this, () => this.cancel());
=======
		super(...e), this.colors = [], this.busy = !1, this.adjusted = !1, this.mapping = {}, this.leftOut = /* @__PURE__ */ new Set(), this.chosenEntities = {}, this.chosenSlots = {}, this.step = "report", this.modal = new Eh(this, () => this.cancel());
>>>>>>> origin/studio_v2
	}
	static {
		this.styles = [
			G,
<<<<<<< HEAD
			K,
			kh,
			Ah,
=======
			wh,
			Th,
>>>>>>> origin/studio_v2
			F`
      .dialog {
        width: min(480px, 100%);
      }
      .dialog h2:focus {
        outline: none;
      }
      .body {
        display: grid;
        gap: 12px;
        padding: 4px 20px 16px;
        font-size: 13px;
        line-height: 1.5;
      }
      .body p {
        margin: 0;
        color: var(--studio-muted);
      }
      .body ul {
        margin: 4px 0 0;
        padding-inline-start: 20px;
        overflow-wrap: anywhere;
      }
      .mapping {
        display: grid;
        gap: 8px;
      }
      .mapping-row {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 20px minmax(0, 1.4fr);
        align-items: center;
        gap: 8px;
      }
      .source {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        font-family: var(--code-font-family, monospace);
        font-size: 12px;
      }
      .swatch {
        flex: none;
        width: 18px;
        height: 18px;
        border: 1px solid var(--studio-border);
        border-radius: 5px;
      }
      .arrow {
        color: var(--studio-muted);
        text-align: center;
      }
    `
		];
	}
	willUpdate(e) {
		e.has("report") && (this.leftOut = /* @__PURE__ */ new Set()), e.has("colors") && (this.mapping = Cf(this.colors)), e.has("entities") && (this.chosenEntities = {}, this.chosenSlots = {}, this.step = this.hasReport ? "report" : "entities"), (e.has("entities") || e.has("leftOut")) && (this.questions = this.remainingQuestions());
	}
	updated(e) {
		e.get("step") !== void 0 && this.renderRoot.querySelector("h2")?.focus();
	}
	get hasReport() {
<<<<<<< HEAD
		return this.display !== void 0 || this.report !== void 0 && dm(this.report);
	}
	remainingQuestions() {
		return this.entities && lm(this.entities, this.leftOut);
	}
	get asksForEntities() {
		return this.questions !== void 0 && om(this.questions);
	}
	get offersEntities() {
		return this.questions !== void 0 && am(this.questions);
=======
		return this.display !== void 0 || this.report !== void 0 && om(this.report);
	}
	remainingQuestions() {
		return this.entities && im(this.entities, this.leftOut);
	}
	get asksForEntities() {
		return this.questions !== void 0 && tm(this.questions);
	}
	get offersEntities() {
		return this.questions !== void 0 && em(this.questions);
>>>>>>> origin/studio_v2
	}
	get palette() {
		return this.display?.palette;
	}
	cancel() {
		W(this, "import-cancel");
	}
	showStep(e) {
		this.step = e;
	}
	confirm() {
		let e = new Set(this.questions?.entities.map(({ id: e }) => e)), t = Object.fromEntries(Object.entries(this.chosenEntities).filter(([t]) => e.has(t)));
		this.confirmWith(t, this.chosenSlots);
	}
	skip() {
		this.confirmWith({}, {});
	}
	confirmWith(e, t) {
		let n = [...this.leftOut];
		W(this, "import-confirm", { choices: {
			colorMap: this.mapping,
			leaveOut: n,
			entities: e,
			slots: t
		} });
	}
	onChooseEntity(e) {
		e.stopPropagation();
		let { id: t, chosen: n } = e.detail, r = { ...this.chosenEntities };
		n === void 0 || n === t ? delete r[t] : r[t] = n, this.chosenEntities = r;
	}
	onChooseForSlot(e) {
		e.stopPropagation();
		let { id: t, chosen: n } = e.detail, r = { ...this.chosenSlots };
		n.length === 0 ? delete r[t] : r[t] = n, this.chosenSlots = r;
	}
	onLeaveOut(e) {
		e.stopPropagation();
		let { ids: t, leaveOut: n } = e.detail, r = new Set(this.leftOut);
		for (let e of t) n ? r.add(e) : r.delete(e);
		this.leftOut = r;
	}
	onTargetChange(e) {
		e.stopPropagation();
		let { key: t, value: n } = e.detail;
		typeof n == "string" && (this.mapping = {
			...this.mapping,
			[t]: n
		});
	}
	targetField(e) {
		return {
			key: e.source,
			label: "",
			shape: "color",
			section: "appearance",
			default: e.suggestion
		};
	}
	renderRow(e) {
		let t = To(e.source) ?? "transparent";
		return I`
      <div class="mapping-row" data-source-color=${e.source}>
        <span class="source">
          <span class="swatch" style=${`background: ${t}`}></span>
          ${e.source}
        </span>
        <span class="arrow" aria-hidden="true">→</span>
        <ods-value-field
          .hass=${this.hass}
          .field=${this.targetField(e)}
          .value=${this.mapping[e.source] ?? e.suggestion}
          .palette=${this.palette}
          .display=${this.display}
          @primitive-field-change=${this.onTargetChange}
        ></ods-value-field>
      </div>
    `;
	}
	renderMapping() {
		return this.colors.length === 0 ? L : I`
      <ha-alert alert-type="warning">
        <strong>${i.importDialog.colorsTitle}</strong>
        <br />
        ${i.importDialog.colorsHelp}
      </ha-alert>
      <div class="mapping">
        ${this.colors.map((e) => this.renderRow(e))}
      </div>
    `;
	}
	renderReplaceNotice() {
		if (!this.replaces) return L;
		let e = i.importDialog;
		return I`
      <p>${this.replaces === "basic" ? e.replacesBasic : e.replaces}</p>
    `;
	}
	renderNote(e) {
		return I`
      <ha-alert alert-type="info">
        <strong>${e.title}</strong>
        <br />
        ${e.help}
        ${e.names.length > 0 ? I`
                <ul>
                  ${e.names.map((e) => I`
                      <li>${e}</li>
                    `)}
                </ul>
              ` : L}
      </ha-alert>
    `;
	}
	renderNotes() {
<<<<<<< HEAD
		return this.report ? um(this.report).map((e) => this.renderNote(e)) : [];
=======
		return this.report ? am(this.report).map((e) => this.renderNote(e)) : [];
>>>>>>> origin/studio_v2
	}
	renderAddresses() {
		let e = this.report?.webAddresses ?? [];
		return e.length === 0 ? L : I`
      <ods-import-addresses
        .addresses=${e}
        .leftOut=${this.leftOut}
        @import-leave-out=${this.onLeaveOut}
      ></ods-import-addresses>
    `;
	}
	renderAdjusted() {
		return this.adjusted ? I`
      <ha-alert alert-type="info">${i.importDialog.adjusted}</ha-alert>
    ` : L;
	}
	renderReport() {
		return I`
      ${this.renderReplaceNotice()} ${this.renderNotes()}
      ${this.renderAdjusted()} ${this.renderMapping()} ${this.renderAddresses()}
    `;
	}
	renderEntities() {
		return I`
      <ods-import-entities
        .hass=${this.hass}
        .questions=${this.questions}
        .missingWidgets=${this.report?.missingWidgets ?? []}
        .entities=${this.chosenEntities}
        .slots=${this.chosenSlots}
        @import-entity-choose=${this.onChooseEntity}
        @import-slot-choose=${this.onChooseForSlot}
      ></ods-import-entities>
    `;
	}
	renderButton(e, t, n) {
		return I`
      <ha-button
        appearance=${t}
        .disabled=${this.busy}
        @click=${n}
      >
        ${e}
      </ha-button>
    `;
	}
	renderActions() {
		let e = i.importDialog;
		if (this.step === "report" && this.asksForEntities) return this.renderButton(e.entities.next, "filled", () => this.showStep("entities"));
		let t = this.renderButton(e.confirm, "filled", () => this.confirm());
		return this.step === "report" ? t : I`
      ${this.hasReport ? this.renderButton(e.entities.back, "plain", () => this.showStep("report")) : L}
      ${this.offersEntities ? this.renderButton(e.entities.skip, "plain", () => this.skip()) : L}
      ${t}
    `;
	}
	get heading() {
		let { heading: e, entities: t } = i.importDialog;
		return this.step === "report" ? e : this.offersEntities ? t.heading : t.nothingToChoose;
	}
	render() {
		return I`
      <dialog class="scrim" tabindex="-1" aria-labelledby="import-title">
        <section class="dialog">
          <header>
            <div>
              <span class="eyebrow">${i.importDialog.eyebrow}</span>
              <h2 id="import-title" tabindex="-1">${this.heading}</h2>
            </div>
            <button
              class="icon-button"
              aria-label=${i.common.close}
              @click=${this.cancel}
            >
              <ha-icon icon="mdi:close"></ha-icon>
            </button>
          </header>
          <div class="body">
            ${this.step === "report" ? this.renderReport() : this.renderEntities()}
          </div>
          <footer>
            <ha-button appearance="plain" @click=${this.cancel}>
              ${i.common.cancel}
            </ha-button>
            ${this.renderActions()}
          </footer>
        </section>
      </dialog>
    `;
	}
};
J([B({ attribute: !1 })], X.prototype, "hass", void 0), J([B({ attribute: !1 })], X.prototype, "report", void 0), J([B({ attribute: !1 })], X.prototype, "entities", void 0), J([B({ attribute: !1 })], X.prototype, "colors", void 0), J([B({ attribute: !1 })], X.prototype, "replaces", void 0), J([B({ type: Boolean })], X.prototype, "busy", void 0), J([B({ type: Boolean })], X.prototype, "adjusted", void 0), J([B({ attribute: !1 })], X.prototype, "display", void 0), J([V()], X.prototype, "mapping", void 0), J([V()], X.prototype, "leftOut", void 0), J([V()], X.prototype, "chosenEntities", void 0), J([V()], X.prototype, "chosenSlots", void 0), J([V()], X.prototype, "step", void 0), J([V()], X.prototype, "questions", void 0), X = J([z("ods-import-dialog")], X);
//#endregion
//#region src/ods-context-menu.ts
<<<<<<< HEAD
var v_ = class extends R {
=======
var e_ = class extends R {
>>>>>>> origin/studio_v2
	constructor(...e) {
		super(...e), this.entries = [], this.label = "";
	}
	static {
		this.styles = [G, F`
      :host {
        display: block;
        width: 228px;
      }
      .menu {
        padding: 5px;
        border: 1px solid var(--studio-border);
        border-radius: 8px;
        background: var(--studio-surface);
        box-shadow: 0 16px 36px rgba(0, 0, 0, 0.18);
      }
      .menu button {
        width: 100%;
        min-height: 36px;
        display: grid;
        grid-template-columns: 20px minmax(0, 1fr) auto;
        align-items: center;
        gap: 8px;
        padding: 0 9px;
        border: 0;
        border-radius: 6px;
        text-align: start;
        color: var(--studio-text);
        background: transparent;
        font-size: 12px;
      }
      .menu button:hover:not(:disabled),
      .menu button:focus-visible {
        outline: 0;
        background: var(--secondary-background-color, #f3f5f6);
      }
      .menu button:disabled {
        cursor: default;
        opacity: 0.4;
      }
      .menu button.delete {
        color: var(--error-color, #db4437);
      }
      .menu .separator {
        height: 1px;
        margin: 4px 2px;
        background: var(--studio-border);
      }
      .menu .shortcut {
        color: var(--studio-muted);
        font-size: 11px;
        letter-spacing: 0.04em;
      }
      .menu ha-icon {
        width: 16px;
        height: 16px;
        --mdc-icon-size: 16px;
      }
    `];
	}
	select(e, t) {
		e.stopPropagation(), W(this, "menu-select", { id: t.id });
	}
	renderEntry(e) {
		return I`
      ${e.separatorBefore ? I`
              <div class="separator" role="separator"></div>
            ` : L}
      <button
        class=${e.danger ? "delete" : ""}
        role="menuitem"
        data-command=${e.id}
        ?disabled=${e.disabled}
        @click=${(t) => this.select(t, e)}
      >
        <ha-icon icon=${e.icon}></ha-icon>
        <span>${e.label}</span>
        <span class="shortcut">${e.shortcut ?? ""}</span>
      </button>
    `;
	}
	render() {
		return I`
      <div class="menu" role="menu" aria-label=${this.label}>
        ${this.entries.map((e) => this.renderEntry(e))}
      </div>
    `;
	}
};
<<<<<<< HEAD
J([B({ attribute: !1 })], v_.prototype, "entries", void 0), J([B()], v_.prototype, "label", void 0), v_ = J([z("ods-context-menu")], v_);
//#endregion
//#region src/ods-shortcuts-dialog.ts
var y_ = [
=======
q([B({ attribute: !1 })], e_.prototype, "entries", void 0), q([B()], e_.prototype, "label", void 0), e_ = q([z("ods-context-menu")], e_);
//#endregion
//#region src/ods-shortcuts-dialog.ts
var t_ = [
>>>>>>> origin/studio_v2
	"edit",
	"arrange",
	"group",
	"view",
	"history"
<<<<<<< HEAD
], b_ = class extends R {
	constructor(...e) {
		super(...e), this.modal = new jh(this, () => this.close());
=======
], n_ = class extends R {
	constructor(...e) {
		super(...e), this.modal = new Eh(this, () => this.close());
>>>>>>> origin/studio_v2
	}
	static {
		this.styles = [
			G,
<<<<<<< HEAD
			K,
			kh,
=======
			wh,
>>>>>>> origin/studio_v2
			F`
      :host {
        display: contents;
      }
      .dialog {
        width: min(520px, 100%);
        max-height: calc(100vh - 40px);
        overflow: auto;
        border-radius: 14px;
        background: var(--studio-surface);
        box-shadow: 0 24px 80px rgba(0, 0, 0, 0.35);
      }
      .dialog > header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 18px 20px 8px;
      }
      .dialog h2 {
        margin: 3px 0 0;
        font-size: 21px;
      }
      section {
        padding: 6px 20px 12px;
      }
      h3 {
        margin: 10px 0 6px;
        color: var(--studio-muted);
        font-size: 10px;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }
      dl {
        display: grid;
        grid-template-columns: 1fr auto;
        gap: 6px 16px;
        margin: 0;
        font-size: 13px;
      }
      dd {
        margin: 0;
        color: var(--studio-muted);
        font: 12px var(--code-font-family, monospace);
      }
    `
		];
	}
	close() {
		W(this, "shortcuts-close");
	}
	renderGroup(e) {
		let t = Rd(), n = ju.filter((t) => t.group === e && t.shortcuts.length > 0).map((e) => {
			let n = zu(e, {
				canUndo: !0,
				canRedo: !0
			}, t), r = e.shortcuts.map((n) => zu({
				...e,
				shortcuts: [n]
			}, {
				canUndo: !0,
				canRedo: !0
			}, t).shortcut).join(" · ");
			return I`
        <dt>${n.label}</dt>
        <dd>${r}</dd>
      `;
		});
		return I`
      <section>
        <h3>${i.shortcuts.groups[e]}</h3>
        <dl>${n}</dl>
      </section>
    `;
	}
	render() {
		return I`
      <dialog class="scrim" tabindex="-1" aria-label=${i.shortcuts.title}>
        <div class="dialog">
          <header>
            <div>
              <span class="eyebrow">${i.shortcuts.eyebrow}</span>
              <h2>${i.shortcuts.title}</h2>
            </div>
            <button
              class="icon-button"
              aria-label=${i.common.close}
              @click=${this.close}
            >
              <ha-icon icon="mdi:close"></ha-icon>
            </button>
          </header>
<<<<<<< HEAD
          ${y_.map((e) => this.renderGroup(e))}
=======
          ${t_.map((e) => this.renderGroup(e))}
>>>>>>> origin/studio_v2
        </div>
      </dialog>
    `;
	}
};
<<<<<<< HEAD
b_ = J([z("ods-shortcuts-dialog")], b_);
//#endregion
//#region src/ods-basic-steps.ts
var x_ = class extends R {
=======
n_ = q([z("ods-shortcuts-dialog")], n_);
//#endregion
//#region src/ods-basic-steps.ts
var r_ = class extends R {
>>>>>>> origin/studio_v2
	constructor(...e) {
		super(...e), this.step = "layout";
	}
	static {
		this.styles = [
			G,
<<<<<<< HEAD
			K,
			Cm,
=======
			vm,
>>>>>>> origin/studio_v2
			F`
      :host {
        display: block;
        padding: var(--ha-space-2, 8px) 9px;
        border-inline-end: 1px solid var(--studio-border);
        border-bottom: 1px solid var(--studio-border);
        background: var(--studio-surface);
      }
      .segmented {
        height: 32px;
      }
      .segmented button {
        font-size: 12px;
      }
      .segmented button[aria-pressed="true"] {
        background: var(--studio-accent);
      }
    `
		];
	}
	renderStep(e, t) {
		return I`
      <button
        type="button"
        aria-pressed=${this.step === e ? "true" : "false"}
        @click=${() => W(this, "basic-step-change", { step: e })}
      >
        ${t}
      </button>
    `;
	}
	render() {
		return I`
      <div
        class="segmented"
        role="group"
        aria-label=${i.basic.stepsLabel}
      >
        ${this.renderStep("layout", i.basic.stepLayout)}
        ${this.renderStep("widgets", i.basic.stepWidgets)}
      </div>
    `;
	}
};
<<<<<<< HEAD
J([B()], x_.prototype, "step", void 0), x_ = J([z("ods-basic-steps")], x_);
//#endregion
//#region src/ods-broken-card.ts
var S_ = class extends R {
=======
q([B()], r_.prototype, "step", void 0), r_ = q([z("ods-basic-steps")], r_);
//#endregion
//#region src/ods-broken-card.ts
var i_ = class extends R {
>>>>>>> origin/studio_v2
	constructor(...e) {
		super(...e), this.language = "en";
	}
	static {
		this.styles = [
			G,
<<<<<<< HEAD
			K,
			xm,
			Sm,
=======
			gm,
			_m,
>>>>>>> origin/studio_v2
			F`
      :host {
        display: contents;
      }
      .dashboard-card-preview {
        align-content: center;
        gap: var(--ha-space-2, 8px);
        padding: var(--ha-space-4, 16px);
        text-align: center;
      }
      .dashboard-card-preview ha-icon {
        width: 28px;
        height: 28px;
        color: var(--error-color, #db4437);
        --mdc-icon-size: 28px;
      }
      .hint {
        font-size: 12px;
        line-height: 1.4;
      }
      .reason {
        display: -webkit-box;
        overflow: hidden;
        color: var(--studio-muted);
        font-size: 11px;
        line-height: 1.4;
        overflow-wrap: anywhere;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 3;
      }
    `
		];
	}
	open() {
		W(this, "broken-dashboard-open", { dashboardId: this.dashboard.id });
	}
	render() {
		let { id: e, name: t, error: n } = this.dashboard, r = jd(this.dashboard, this.language);
		return I`
      <article class="dashboard-card" data-dashboard-id=${e}>
        <div class="dashboard-card-preview">
          <ha-icon icon="mdi:alert-circle-outline"></ha-icon>
          <span class="hint">${i.gallery.broken.hint}</span>
          <span class="reason">${n}</span>
        </div>
        <div class="dashboard-card-copy">
          <span class="dashboard-card-title">
            <strong>${t}</strong>
            <span class="status broken">${i.gallery.broken.status}</span>
          </span>
          <small>${r ? i.gallery.updated(r) : ""}</small>
        </div>
        <button
          class="dashboard-card-open"
          aria-label=${i.gallery.broken.open(t)}
          @click=${this.open}
        ></button>
      </article>
    `;
	}
};
<<<<<<< HEAD
J([B({ attribute: !1 })], S_.prototype, "dashboard", void 0), J([B()], S_.prototype, "language", void 0), S_ = J([z("ods-broken-card")], S_);
//#endregion
//#region src/ods-broken-dialog.ts
var C_ = class extends R {
=======
q([B({ attribute: !1 })], i_.prototype, "dashboard", void 0), q([B()], i_.prototype, "language", void 0), i_ = q([z("ods-broken-card")], i_);
//#endregion
//#region src/ods-broken-dialog.ts
var a_ = class extends R {
>>>>>>> origin/studio_v2
	constructor(...e) {
		super(...e), this.saving = !1, this.error = "";
	}
	static {
		this.styles = [
			G,
			K,
			F`
      :host {
        display: contents;
      }
      .content {
        display: grid;
        gap: var(--ha-space-3, 12px);
        padding: 8px 22px 22px;
        font-size: 13px;
        line-height: 1.5;
      }
      .content p {
        margin: 0;
      }
      .reason {
        display: block;
        margin-top: var(--ha-space-1, 4px);
        padding: var(--ha-space-2, 8px);
        border-radius: 7px;
        background: var(--secondary-background-color, #f3f5f6);
        font-family: var(--code-font-family, monospace);
        font-size: 12px;
        overflow-wrap: anywhere;
        user-select: text;
      }
    `
		];
	}
	close() {
		W(this, "broken-dashboard-close");
	}
	exportRecord() {
		W(this, "broken-dashboard-export", { dashboard: this.dashboard });
	}
	showVersions() {
		W(this, "broken-dashboard-versions", { dashboard: this.dashboard });
	}
	requestDelete() {
		W(this, "broken-dashboard-delete", { dashboard: this.dashboard });
	}
	render() {
		let e = i.gallery.broken;
		return I`
      <ha-dialog
        .open=${!0}
        width="small"
        header-title=${e.title}
        header-subtitle=${this.dashboard.name}
        @closed=${this.close}
      >
        <div class="content">
          ${this.error ? I`
                  <ha-alert alert-type="error">${this.error}</ha-alert>
                ` : L}
          <p>${e.kept}</p>
          <p>
            ${e.reason}
            <code class="reason">${this.dashboard.error}</code>
          </p>
          <p>${e.recover}</p>
          <p>
            ${e.versions}
            <ha-button
              appearance="plain"
              size="small"
              .disabled=${this.saving}
              @click=${this.showVersions}
            >
              ${i.gallery.menu.versions}
            </ha-button>
          </p>
          <p>${e.copy}</p>
        </div>
        <ha-dialog-footer slot="footer">
          <ha-button
            slot="secondaryAction"
            variant="danger"
            appearance="plain"
            .disabled=${this.saving}
            @click=${this.requestDelete}
          >
            ${i.gallery.deleteAction}
          </ha-button>
          <ha-button
            slot="primaryAction"
            appearance="filled"
            @click=${this.exportRecord}
          >
            ${e.export}
          </ha-button>
        </ha-dialog-footer>
      </ha-dialog>
    `;
	}
};
<<<<<<< HEAD
J([B({ attribute: !1 })], C_.prototype, "dashboard", void 0), J([B({ type: Boolean })], C_.prototype, "saving", void 0), J([B()], C_.prototype, "error", void 0), C_ = J([z("ods-broken-dialog")], C_);
//#endregion
//#region src/display-shape.ts
var w_ = .03, T_ = 2.5, E_ = 5, D_ = (e, t, n) => Math.min(n, Math.max(t, e)), O_ = (e) => e === 90 || e === 270, k_ = (e, t) => O_(t) ? {
	width: e.height,
	height: e.width
} : e, A_ = (e, t) => {
	let n = k_(e, e.rotation), r = D_(Math.min(t.width, t.height) * w_, T_, E_), i = Math.min((t.width - 2 * r) / n.width, (t.height - 2 * r) / n.height), a = {
=======
q([B({ attribute: !1 })], a_.prototype, "dashboard", void 0), q([B({ type: Boolean })], a_.prototype, "saving", void 0), q([B()], a_.prototype, "error", void 0), a_ = q([z("ods-broken-dialog")], a_);
//#endregion
//#region src/display-shape.ts
var o_ = .03, s_ = 2.5, c_ = 5, l_ = (e, t, n) => Math.min(n, Math.max(t, e)), u_ = (e) => e === 90 || e === 270, d_ = (e, t) => u_(t) ? {
	width: e.height,
	height: e.width
} : e, f_ = (e, t) => {
	let n = d_(e, e.rotation), r = l_(Math.min(t.width, t.height) * o_, s_, c_), i = Math.min((t.width - 2 * r) / n.width, (t.height - 2 * r) / n.height), a = {
>>>>>>> origin/studio_v2
		width: n.width * i,
		height: n.height * i
	};
	return {
		housing: {
			width: a.width + 2 * r,
			height: a.height + 2 * r
		},
		screen: a,
		bezel: r
	};
<<<<<<< HEAD
}, j_ = (e) => e * Math.PI / 180, M_ = (e, t) => {
	let n = Math.abs(Math.cos(j_(t))), r = Math.abs(Math.sin(j_(t)));
=======
}, p_ = (e) => e * Math.PI / 180, m_ = (e, t) => {
	let n = Math.abs(Math.cos(p_(t))), r = Math.abs(Math.sin(p_(t)));
>>>>>>> origin/studio_v2
	return {
		width: e.width * n + e.height * r,
		height: e.width * r + e.height * n
	};
<<<<<<< HEAD
}, N_ = (e, t, n) => {
	let r = M_(e, t);
	return Math.min(1, n.width / r.width, n.height / r.height);
}, P_ = (e, t) => {
	let n = Math.abs(Math.cos(j_(t))), r = Math.abs(Math.sin(j_(t))), i = M_(e, t), a = i.width / i.height, o = Math.min(e.width / (n + r / a), e.height / (r + n / a));
=======
}, h_ = (e, t, n) => {
	let r = m_(e, t);
	return Math.min(1, n.width / r.width, n.height / r.height);
}, g_ = (e, t) => {
	let n = Math.abs(Math.cos(p_(t))), r = Math.abs(Math.sin(p_(t))), i = m_(e, t), a = i.width / i.height, o = Math.min(e.width / (n + r / a), e.height / (r + n / a));
>>>>>>> origin/studio_v2
	return {
		width: o,
		height: o / a
	};
<<<<<<< HEAD
}, F_ = 6, I_ = 9, L_ = .13, R_ = .76, z_ = (e) => Math.sin(Math.PI / 2 * e), B_ = (e) => 1 - (1 - e) ** 3, V_ = (e) => Math.min(1, Math.max(0, e)), H_ = (e, t, n) => {
	let r = Math.sign(t - e);
	if (r === 0) return t;
	let i = V_(n);
	if (i >= 1) return t;
	if (i < L_) {
		let t = z_(i / L_);
		return e - r * F_ * t;
	}
	if (i < R_) {
		let n = B_((i - L_) / .63);
		return e - r * F_ + (t - e + r * 15) * n;
	}
	let a = B_((i - R_) / .24);
	return t + r * I_ * (1 - a);
}, U_ = (e, t) => {
	let n = (t - (e % 360 + 360) % 360 + 540) % 360 - 180;
	return n === -180 ? 180 : n;
}, W_ = {
	width: 240,
	height: 92
}, G_ = class extends R {
	constructor(...e) {
		super(...e), this.width = 800, this.height = 480, this.rotation = 0, this.background = "white", this.accent = "#202124", this.box = W_, this.turns = !1, this.angle = 0, this.target = 0, this.frame = 0;
=======
}, __ = 6, v_ = 9, y_ = .13, b_ = .76, x_ = (e) => Math.sin(Math.PI / 2 * e), S_ = (e) => 1 - (1 - e) ** 3, C_ = (e) => Math.min(1, Math.max(0, e)), w_ = (e, t, n) => {
	let r = Math.sign(t - e);
	if (r === 0) return t;
	let i = C_(n);
	if (i >= 1) return t;
	if (i < y_) {
		let t = x_(i / y_);
		return e - r * __ * t;
	}
	if (i < b_) {
		let n = S_((i - y_) / .63);
		return e - r * __ + (t - e + r * 15) * n;
	}
	let a = S_((i - b_) / .24);
	return t + r * v_ * (1 - a);
}, T_ = (e, t) => {
	let n = (t - (e % 360 + 360) % 360 + 540) % 360 - 180;
	return n === -180 ? 180 : n;
}, E_ = {
	width: 240,
	height: 92
}, D_ = class extends R {
	constructor(...e) {
		super(...e), this.width = 800, this.height = 480, this.rotation = 0, this.background = "white", this.accent = "#202124", this.box = E_, this.turns = !1, this.angle = 0, this.target = 0, this.frame = 0;
>>>>>>> origin/studio_v2
	}
	static {
		this.styles = F`
    :host {
      display: block;
    }
    svg {
      display: block;
      width: 100%;
      height: 100%;
    }
    .housing {
      fill: #35383b;
    }
    .screen {
      stroke: color-mix(in srgb, var(--studio-text, #202124) 30%, transparent);
      stroke-width: 0.5;
    }
    .light {
      fill: #4fd1a5;
    }
    .button {
      fill: #8a9096;
    }
    .skeleton-title {
      fill: color-mix(in srgb, var(--studio-muted, #68727a) 50%, transparent);
    }
    .skeleton-line {
      fill: color-mix(in srgb, var(--studio-muted, #68727a) 28%, transparent);
    }
    .skeleton-block {
      fill: color-mix(
        in srgb,
        var(--display-accent, #202124) 18%,
        var(--studio-surface, #fff)
      );
    }
    .skeleton-accent {
      fill: var(--display-accent, #202124);
    }
  `;
	}
	connectedCallback() {
		super.connectedCallback(), this.angle = this.rotation, this.target = this.rotation;
	}
	disconnectedCallback() {
		super.disconnectedCallback(), cancelAnimationFrame(this.frame);
	}
	willUpdate(e) {
		e.has("rotation") && this.hasUpdated && this.turnTo(this.rotation);
	}
	turnTo(e) {
		cancelAnimationFrame(this.frame);
		let t = this.angle;
<<<<<<< HEAD
		if (this.target += U_(this.target, e), !this.turns || K_()) {
=======
		if (this.target += T_(this.target, e), !this.turns || O_()) {
>>>>>>> origin/studio_v2
			this.angle = this.target;
			return;
		}
		let n = this.target, r = performance.now(), i = (e) => {
			let a = (e - r) / 860;
<<<<<<< HEAD
			this.angle = H_(t, n, a), a < 1 && (this.frame = requestAnimationFrame(i));
=======
			this.angle = w_(t, n, a), a < 1 && (this.frame = requestAnimationFrame(i));
>>>>>>> origin/studio_v2
		};
		this.frame = requestAnimationFrame(i);
	}
	renderSkeleton(e) {
		let t = -e.width / 2, n = -e.height / 2, r = Math.max(3, e.height * .04), i = n + e.height * .25;
		return rl`
      <rect
        class="skeleton-title"
        x=${t + e.width * .12}
        y=${i}
        width=${e.width * .25}
        height=${r}
        rx=${r / 2}
      ></rect>
      <circle
        class="skeleton-accent"
        cx=${t + e.width * .88 - 2.5}
        cy=${i + r / 2}
        r="2.5"
      ></circle>
      <rect
        class="skeleton-block"
        x=${t + e.width * .12}
        y=${n + e.height * .48}
        width=${e.width * .72}
        height=${e.height * .13}
        rx=${e.height * .065}
      ></rect>
      <rect
        class="skeleton-line"
        x=${t + e.width * .12}
        y=${n + e.height * .7}
        width=${e.width * .48}
        height=${r}
        rx=${r / 2}
      ></rect>
    `;
	}
	renderHousing(e) {
		let { housing: t, screen: n, bezel: r } = e;
		return rl`
      <rect
        class="housing"
        x=${-t.width / 2}
        y=${-t.height / 2}
        width=${t.width}
        height=${t.height}
        rx=${r * 1.6}
      ></rect>
      <rect
        class="screen"
        x=${-n.width / 2}
        y=${-n.height / 2}
        width=${n.width}
        height=${n.height}
        rx="1"
        fill=${this.background}
      ></rect>
      <circle
        class="light"
        cx=${-t.width / 2 + r * 1.6}
        cy=${t.height / 2 - r / 2}
        r=${r * .32}
      ></circle>
      <rect
        class="button"
        x=${t.width / 2 - r * 7}
        y=${t.height / 2 - r * .78}
        width=${r * 5}
        height=${r * .5}
        rx=${r * .25}
      ></rect>
    `;
	}
	render() {
<<<<<<< HEAD
		let e = this.box, t = A_({
			width: this.width,
			height: this.height,
			rotation: this.rotation
		}, e), n = N_(t.housing, this.angle, e), r = P_(t.screen, this.angle), a = `${i.common.sizeInPixels(this.width, this.height)} · ${this.rotation}°`, o = `translate(${`${e.width / 2} ${e.height / 2}`}) rotate(${this.angle}) scale(${n})`;
=======
		let e = this.box, t = f_({
			width: this.width,
			height: this.height,
			rotation: this.rotation
		}, e), n = h_(t.housing, this.angle, e), r = g_(t.screen, this.angle), a = `${i.common.sizeInPixels(this.width, this.height)} · ${this.rotation}°`, o = `translate(${`${e.width / 2} ${e.height / 2}`}) rotate(${this.angle}) scale(${n})`;
>>>>>>> origin/studio_v2
		return I`
      <svg
        viewBox="0 0 ${e.width} ${e.height}"
        style="--display-accent: ${this.accent}"
        role="img"
        aria-label=${a}
      >
        <g transform=${o}>
          ${this.renderHousing(t)}
          <g transform="rotate(${-this.angle})">${this.renderSkeleton(r)}</g>
        </g>
      </svg>
    `;
	}
};
<<<<<<< HEAD
J([B({ type: Number })], G_.prototype, "width", void 0), J([B({ type: Number })], G_.prototype, "height", void 0), J([B({ type: Number })], G_.prototype, "rotation", void 0), J([B()], G_.prototype, "background", void 0), J([B()], G_.prototype, "accent", void 0), J([B({ attribute: !1 })], G_.prototype, "box", void 0), J([B({ type: Boolean })], G_.prototype, "turns", void 0), J([V()], G_.prototype, "angle", void 0), G_ = J([z("ods-display-preview")], G_);
var K_ = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches, q_ = {
	width: 240,
	height: 92
}, J_ = () => [
=======
q([B({ type: Number })], D_.prototype, "width", void 0), q([B({ type: Number })], D_.prototype, "height", void 0), q([B({ type: Number })], D_.prototype, "rotation", void 0), q([B()], D_.prototype, "background", void 0), q([B()], D_.prototype, "accent", void 0), q([B({ attribute: !1 })], D_.prototype, "box", void 0), q([B({ type: Boolean })], D_.prototype, "turns", void 0), q([V()], D_.prototype, "angle", void 0), D_ = q([z("ods-display-preview")], D_);
var O_ = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches, k_ = {
	width: 240,
	height: 92
}, A_ = () => [
>>>>>>> origin/studio_v2
	{
		id: "rename",
		label: i.gallery.menu.rename,
		icon: "mdi:pencil-outline"
	},
	{
		id: "duplicate",
		label: i.gallery.menu.duplicate,
		icon: "mdi:content-copy"
	},
	{
		id: "settings",
		label: i.gallery.menu.settings,
		icon: "mdi:cog-outline"
	},
	{
		id: "versions",
		label: i.gallery.menu.versions,
		icon: "mdi:history"
	},
	{
		id: "delete",
		label: i.gallery.menu.delete,
		icon: "mdi:delete-outline",
		danger: !0
	}
<<<<<<< HEAD
], Y_ = class extends R {
=======
], j_ = class extends R {
>>>>>>> origin/studio_v2
	constructor(...e) {
		super(...e), this.language = "en", this.menuOpen = !1, this.renaming = !1, this.draftName = "";
	}
	static {
		this.styles = [
			G,
<<<<<<< HEAD
			K,
			xm,
			Sm,
=======
			gm,
			_m,
>>>>>>> origin/studio_v2
			F`
      :host {
        display: contents;
      }
      .dashboard-card.menu-open {
        z-index: 20;
      }
      .dashboard-resolution {
        position: absolute;
        right: 11px;
        bottom: 8px;
        color: var(--studio-muted);
        font: 9px var(--code-font-family, monospace);
      }
      .dashboard-rename-input {
        position: relative;
        z-index: 7;
        min-width: 0;
        width: 100%;
        height: 28px;
        padding: 0 7px;
        border: 1px solid var(--studio-accent);
        border-radius: 6px;
        outline: 0;
        background: var(--secondary-background-color, #f3f5f6);
        font-size: 13px;
        font-weight: 700;
        pointer-events: auto;
      }
      .mode-badge {
        position: absolute;
        top: var(--ha-space-2, 8px);
        inset-inline-start: var(--ha-space-2, 8px);
        padding: 1px 7px;
        border: 1px solid var(--studio-border);
        border-radius: 999px;
        background: var(--studio-surface);
        color: var(--studio-accent);
        font-size: 10px;
        font-weight: 600;
      }
      .palette-dots {
        position: absolute;
        inset-inline-start: 11px;
        bottom: var(--ha-space-2, 8px);
        display: inline-flex;
        align-items: center;
        gap: 2px;
      }
      .palette-dots i {
        width: 8px;
        height: 8px;
        border: 1px solid
          color-mix(in srgb, var(--studio-text) 22%, transparent);
        border-radius: 50%;
      }
      .dashboard-menu-trigger {
        position: absolute;
        inset-block-start: 9px;
        inset-inline-end: 9px;
        z-index: 5;
        width: 32px;
        height: 32px;
        display: grid;
        place-items: center;
        padding: 0;
        border: 0;
        border-radius: 8px;
        color: var(--studio-muted);
        background: color-mix(in srgb, var(--studio-surface) 90%, transparent);
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
        opacity: 0;
        pointer-events: none;
        transition:
          opacity 120ms ease,
          color 120ms ease,
          background 120ms ease;
      }
      .dashboard-menu-trigger:hover,
      .dashboard-menu-trigger:focus-visible {
        color: var(--studio-text);
        background: var(--studio-surface);
        outline: 0;
      }
      .dashboard-card:hover .dashboard-menu-trigger,
      .dashboard-card:focus-within .dashboard-menu-trigger,
      .dashboard-card.menu-open .dashboard-menu-trigger {
        opacity: 1;
        pointer-events: auto;
      }
      .dashboard-menu-trigger ha-icon {
        width: 17px;
        height: 17px;
        --mdc-icon-size: 17px;
      }
      .dashboard-menu {
        position: absolute;
        inset-block-start: 45px;
        inset-inline-end: 9px;
        z-index: 8;
      }
      @media (hover: none) {
        .dashboard-menu-trigger {
          opacity: 1;
          pointer-events: auto;
        }
      }
    `
		];
	}
	updated(e) {
		e.has("renaming") && this.renaming && (this.renameInput?.focus(), this.renameInput?.select());
	}
	get menuId() {
		return `dashboard-menu-${this.dashboard.id}`;
	}
	open() {
		W(this, "dashboard-open", { dashboard: this.dashboard });
	}
	toggleMenu(e) {
		e.stopPropagation(), W(this, "dashboard-menu-toggle", { dashboardId: this.dashboard.id });
	}
	onMenuSelect(e) {
<<<<<<< HEAD
		let t = J_().find((t) => t.id === e.detail.id);
		t && (e.stopPropagation(), W(this, "dashboard-menu-action", {
=======
		let t = A_().find((t) => t.id === e.detail.id);
		t && (e.stopPropagation(), U(this, "dashboard-menu-action", {
>>>>>>> origin/studio_v2
			dashboard: this.dashboard,
			action: t.id
		}));
	}
	onRenameInput(e) {
		W(this, "dashboard-rename-input", { name: Pd(e) });
	}
	onRenameKeyDown(e) {
		e.stopPropagation(), e.key === "Enter" ? (e.preventDefault(), W(this, "dashboard-rename-commit")) : e.key === "Escape" && (e.preventDefault(), W(this, "dashboard-rename-cancel"));
	}
	commitRename() {
		W(this, "dashboard-rename-commit");
	}
	renderMiniature() {
		let { display: e } = this.dashboard;
		return I`
      <div class="dashboard-card-preview">
        <span class="mode-badge">${this.modeLabel()}</span>
        <ods-display-preview
          .width=${e.width}
          .height=${e.height}
          .rotation=${e.rotation}
          .background=${e.background}
          .accent=${kd(e.palette)}
<<<<<<< HEAD
          .box=${q_}
=======
          .box=${k_}
>>>>>>> origin/studio_v2
        ></ods-display-preview>
        ${this.renderPaletteDots()}
        <span class="dashboard-resolution">${this.resolutionLabel()}</span>
      </div>
    `;
	}
	renderTitle() {
		let { name: e, status: t } = this.dashboard;
		return I`
      <span class="dashboard-card-title">
        ${this.renaming ? I`
                <input
                  class="dashboard-rename-input"
                  aria-label=${i.gallery.renameField(e)}
                  .value=${this.draftName}
                  @input=${this.onRenameInput}
                  @keydown=${this.onRenameKeyDown}
                  @blur=${this.commitRename}
                />
              ` : I`
                <strong>${e}</strong>
              `}
        <span class=${`status ${t}`}>
          ${i.dashboardStatus[t]}
        </span>
      </span>
    `;
	}
	resolutionLabel() {
		let { width: e, height: t, rotation: n } = this.dashboard.display, r = i.common.size(e, t);
		return n === 0 ? r : `${r} · ${n}°`;
	}
	modeLabel() {
		return this.dashboard.mode === "basic" ? i.basic.badgeBasic : i.basic.badgeAdvanced;
	}
	renderPaletteDots() {
		let { palette: e } = this.dashboard.display;
		return I`
      <span
        class="palette-dots"
        role="img"
        aria-label=${xo[e]}
        title=${xo[e]}
      >
        ${So[e].map((e) => I`
            <i style=${H({ background: e })}></i>
          `)}
      </span>
    `;
	}
	renderMenu() {
		return this.menuOpen ? I`
      <ods-context-menu
        class="dashboard-menu"
        id=${this.menuId}
        label=${i.gallery.menuFor(this.dashboard.name)}
<<<<<<< HEAD
        .entries=${J_()}
=======
        .entries=${A_()}
>>>>>>> origin/studio_v2
        @menu-select=${this.onMenuSelect}
      ></ods-context-menu>
    ` : L;
	}
	render() {
		let e = this.dashboard;
		return I`
<<<<<<< HEAD
      <article class=${wm({
=======
      <article class=${ym({
>>>>>>> origin/studio_v2
			"dashboard-card": !0,
			"menu-open": this.menuOpen
		})} data-dashboard-id=${e.id}>
        ${this.renderMiniature()}
        <div class="dashboard-card-copy">
          ${this.renderTitle()}
          <small>
            ${i.gallery.updated(jd(e, this.language))}
          </small>
        </div>
        <button
          class="dashboard-card-open"
          aria-label=${i.gallery.open(e.name)}
          @click=${this.open}
        ></button>
        <button
          class="dashboard-menu-trigger"
          aria-label=${i.gallery.actionsFor(e.name)}
          aria-haspopup="menu"
          aria-controls=${this.menuId}
          aria-expanded=${this.menuOpen}
          @click=${this.toggleMenu}
        >
          <ha-icon icon="mdi:dots-horizontal"></ha-icon>
        </button>
        ${this.renderMenu()}
      </article>
    `;
	}
};
<<<<<<< HEAD
J([B({ attribute: !1 })], Y_.prototype, "dashboard", void 0), J([B()], Y_.prototype, "language", void 0), J([B({ type: Boolean })], Y_.prototype, "menuOpen", void 0), J([B({ type: Boolean })], Y_.prototype, "renaming", void 0), J([B()], Y_.prototype, "draftName", void 0), J([El(".dashboard-rename-input")], Y_.prototype, "renameInput", void 0), Y_ = J([z("ods-dashboard-card")], Y_);
=======
q([B({ attribute: !1 })], j_.prototype, "dashboard", void 0), q([B()], j_.prototype, "language", void 0), q([B({ type: Boolean })], j_.prototype, "menuOpen", void 0), q([B({ type: Boolean })], j_.prototype, "renaming", void 0), q([B()], j_.prototype, "draftName", void 0), q([El(".dashboard-rename-input")], j_.prototype, "renameInput", void 0), j_ = q([z("ods-dashboard-card")], j_);
>>>>>>> origin/studio_v2
//#endregion
//#region src/ods-gallery.ts
var Z = class extends R {
	constructor(...e) {
		super(...e), this.dashboards = [], this.brokenDashboards = [], this.error = "", this.saving = !1, this.searchText = "", this.sort = "updated", this.menuDashboardId = "", this.brokenDashboardId = "", this.onOutsidePointerDown = (e) => {
			this.menuDashboardId && (e.composedPath().some((e) => e instanceof HTMLElement && (e.classList.contains("dashboard-menu") || e.classList.contains("dashboard-menu-trigger"))) || (this.menuDashboardId = ""));
		}, this.onKeyDown = (e) => {
			e.key === "Escape" && (this.menuDashboardId ? (this.menuDashboardId = "", e.stopPropagation()) : this.brokenDashboardId ? (this.closeBroken(), e.stopPropagation()) : this.dialog && (W(this, "dashboard-dialog-close"), e.stopPropagation()));
		};
	}
	static {
		this.styles = [
			G,
<<<<<<< HEAD
			K,
			xm,
=======
			gm,
>>>>>>> origin/studio_v2
			F`
      :host {
        display: contents;
      }
      .dashboard-library {
        height: 100%;
        overflow: auto;
        padding: clamp(22px, 4vw, 48px);
        background: var(--primary-background-color, #f5f7f8);
      }
      .dashboard-library-header,
      .dashboard-library-tools,
      .dashboard-grid,
      .dashboard-library > ha-alert {
        width: min(1180px, 100%);
        margin-inline: auto;
      }
      .dashboard-library-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 18px;
        margin-bottom: 24px;
      }
      .dashboard-library-header h1 {
        margin: 0;
        font-size: 25px;
        letter-spacing: -0.025em;
      }
      .dashboard-library-header p {
        margin: 5px 0 0;
        color: var(--studio-muted);
        font-size: 12px;
      }
      .dashboard-library-actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      /* A block, not an inline box: an inline one sits on the bottom edge of its icon and
         carries the text above the middle of the button. */
      .dashboard-new-button-label {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
        line-height: 1;
      }
      .dashboard-new-button-label ha-icon {
        width: 17px;
        height: 17px;
        line-height: 1;
        --mdc-icon-size: 17px;
      }
      .dashboard-library-tools {
        display: grid;
        grid-template-columns: minmax(220px, 1fr) auto;
        gap: 10px;
        margin-bottom: 18px;
      }
      .dashboard-search,
      .dashboard-sort {
        min-height: 40px;
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 0 12px;
        border: 1px solid var(--studio-border);
        border-radius: 10px;
        background: var(--studio-surface);
      }
      .dashboard-search ha-icon {
        width: 17px;
        color: var(--studio-muted);
      }
      .dashboard-search input {
        width: 100%;
        border: 0;
        outline: 0;
        background: transparent;
      }
      .dashboard-sort span {
        color: var(--studio-muted);
        font-size: 11px;
      }
      .dashboard-sort select {
        min-width: 130px;
        border: 0;
        outline: 0;
        background: transparent;
        font-size: 12px;
      }
      .dashboard-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
        gap: 16px;
        align-items: stretch;
      }
      .dashboard-add-card {
        display: grid;
        place-items: center;
        align-content: center;
        gap: 10px;
        border-style: dashed;
        color: var(--studio-muted);
        box-shadow: none;
      }
      .dashboard-add-card ha-icon {
        width: 38px;
        height: 38px;
        display: grid;
        place-items: center;
        padding: 9px;
        border-radius: 10px;
        color: var(--studio-accent);
        background: var(--studio-accent-soft);
        line-height: 1;
        --mdc-icon-size: 20px;
      }
      .dashboard-add-card strong {
        color: var(--studio-text);
        font-size: 13px;
      }
      .dashboard-no-results {
        min-height: 236px;
        display: grid;
        place-items: center;
        align-content: center;
        gap: 8px;
        color: var(--studio-muted);
        text-align: center;
      }
      .dashboard-no-results ha-icon {
        width: 30px;
        height: 30px;
      }
      .dashboard-no-results strong {
        color: var(--studio-text);
      }
      .dashboard-no-results span {
        font-size: 12px;
      }
      .dashboard-settings-content {
        padding: 18px 22px 22px;
      }
      .dashboard-delete-content {
        padding: 8px 22px 22px;
        color: var(--studio-muted);
        font-size: 13px;
        line-height: 1.5;
      }
      .dashboard-delete-content p {
        margin: 0;
      }
      .dashboard-delete-content p + p {
        margin-top: 8px;
      }
      .dashboard-delete-content strong {
        color: var(--studio-text);
      }
      @media (max-width: 600px) {
        .dashboard-library {
          padding: 18px 12px;
        }
        .dashboard-library-header,
        .dashboard-library-actions {
          flex-wrap: wrap;
        }
        .dashboard-library-tools {
          grid-template-columns: 1fr;
        }
        .dashboard-sort {
          justify-content: space-between;
        }
        .dashboard-grid {
          grid-template-columns: 1fr;
        }
      }
    `
		];
	}
	get language() {
		return this.hass?.language || "en";
	}
	connectedCallback() {
		super.connectedCallback(), window.addEventListener("keydown", this.onKeyDown), window.addEventListener("pointerdown", this.onOutsidePointerDown);
	}
	disconnectedCallback() {
		super.disconnectedCallback(), window.removeEventListener("keydown", this.onKeyDown), window.removeEventListener("pointerdown", this.onOutsidePointerDown);
	}
	openSettings() {
		W(this, "settings-open");
	}
	importFile() {
		W(this, "dashboard-new-from-file");
	}
	onSearchInput(e) {
		this.searchText = Pd(e);
	}
	onSortChange(e) {
		this.sort = Pd(e) === "name" ? "name" : "updated";
	}
	onMenuToggle(e) {
		e.stopPropagation();
		let { dashboardId: t } = e.detail;
		this.menuDashboardId = this.menuDashboardId === t ? "" : t;
	}
	closeMenu() {
		this.menuDashboardId = "";
	}
	openBroken(e) {
		this.brokenDashboardId = e.detail.dashboardId;
	}
	closeBroken() {
		this.brokenDashboardId = "";
	}
	get namedBroken() {
		return this.brokenDashboards.map((e) => ({
			...e,
			name: e.name || i.gallery.broken.unnamed
		}));
	}
	countLabel() {
		let e = i.gallery.count(this.dashboards.length), t = this.brokenDashboards.length;
		return t === 0 ? e : `${e} · ${i.gallery.broken.count(t)}`;
	}
	settingsChanged(e) {
		W(this, "dashboard-settings-change", { value: e.detail.value });
	}
	renderCard(e) {
		let t = this.dialog === "rename" && this.draft?.id === e.id;
		return I`
      <ods-dashboard-card
        .dashboard=${e}
        .language=${this.language}
        .menuOpen=${this.menuDashboardId === e.id}
        .renaming=${t}
        .draftName=${this.draft?.name ?? e.name}
        @dashboard-menu-toggle=${this.onMenuToggle}
        @dashboard-menu-action=${this.closeMenu}
      ></ods-dashboard-card>
    `;
	}
	renderBrokenCard(e) {
		return I`
      <ods-broken-card
        .dashboard=${e}
        .language=${this.language}
        @broken-dashboard-open=${this.openBroken}
      ></ods-broken-card>
    `;
	}
	renderBrokenDialog() {
		let e = this.namedBroken.find((e) => e.id === this.brokenDashboardId);
		return e ? I`
      <ods-broken-dialog
        .dashboard=${e}
        .saving=${this.saving}
        .error=${this.failureInDialog}
        @broken-dashboard-close=${this.closeBroken}
        @broken-dashboard-versions=${this.closeBroken}
        @broken-dashboard-delete=${this.closeBroken}
      ></ods-broken-dialog>
    ` : L;
	}
	renderDeleteDialog() {
		return this.dialog !== "delete" || !this.deleting ? L : I`
      <ha-dialog
        .open=${!0}
        width="small"
        header-title=${i.gallery.deleteTitle}
        @closed=${() => W(this, "dashboard-dialog-close")}
      >
        <div class="dashboard-delete-content">
          ${this.renderError(this.failureInDialog)}
          <p>
            <strong>${this.deleting.name}</strong>
            ${i.gallery.deleteBody}
          </p>
          <p>${i.gallery.deleteWarning}</p>
        </div>
        <ha-dialog-footer slot="footer">
          <ha-button
            slot="secondaryAction"
            appearance="plain"
            @click=${() => W(this, "dashboard-dialog-close")}
          >
            ${i.common.cancel}
          </ha-button>
          <ha-button
            slot="primaryAction"
            variant="danger"
            appearance="filled"
            .disabled=${this.saving}
            @click=${() => W(this, "dashboard-delete-confirm")}
          >
            ${this.saving ? i.gallery.deleting : i.gallery.deleteAction}
          </ha-button>
        </ha-dialog-footer>
      </ha-dialog>
    `;
	}
	get dialogDashboardId() {
		return this.dialog === "delete" ? this.deleting?.id ?? "" : this.dialog === "settings" ? this.draft?.id ?? "" : this.brokenDashboards.some(({ id: e }) => e === this.brokenDashboardId) ? this.brokenDashboardId : "";
	}
	get failureInDialog() {
		return this.failure?.dashboardId === this.dialogDashboardId ? this.failure.message : "";
	}
	get failureOnPage() {
		return this.failureInDialog ? "" : this.failure?.message ?? "";
	}
	renderError(e) {
		return e ? I`
      <ha-alert alert-type="error">${e}</ha-alert>
    ` : L;
	}
	renderSettingsDialog() {
		let e = this.draft;
		return this.dialog !== "settings" || !e ? L : I`
      <ha-dialog
        .open=${!0}
        width="medium"
        header-title=${i.gallery.settingsTitle}
        header-subtitle=${e.name}
        @closed=${() => W(this, "dashboard-dialog-close")}
      >
        <div class="dashboard-settings-content">
          ${this.renderError(this.failureInDialog)}
          <ha-form
            autofocus
            .hass=${this.hass}
            .data=${Qu(e)}
            .schema=${Ed(hd(e))}
            .computeLabel=${Dd}
            .computeHelper=${Cd(e.display.rotation)}
            @value-changed=${this.settingsChanged}
          ></ha-form>
        </div>
        <ha-dialog-footer slot="footer">
          <ha-button
            slot="secondaryAction"
            appearance="plain"
            @click=${() => W(this, "dashboard-dialog-close")}
          >
            ${i.common.cancel}
          </ha-button>
          <ha-button
            slot="primaryAction"
            appearance="filled"
            .disabled=${this.saving || !rd(e)}
            @click=${() => W(this, "dashboard-settings-save")}
          >
            ${this.saving ? i.gallery.saving : i.gallery.settingsSave}
          </ha-button>
        </ha-dialog-footer>
      </ha-dialog>
    `;
	}
	render() {
		let e = id(this.dashboards, this.searchText, this.sort, this.language), t = id(this.namedBroken, this.searchText, this.sort, this.language);
		return I`
      <main class="dashboard-library">
        <header class="dashboard-library-header">
          <div>
            <h1>${i.gallery.title}</h1>
            <p>${this.countLabel()}</p>
          </div>
          <div class="dashboard-library-actions">
            <ha-button
              class="dashboard-settings-button"
              appearance="plain"
              aria-label=${i.settings.open}
              @click=${this.openSettings}
            >
              <span class="dashboard-new-button-label">
                <ha-icon icon="mdi:cog-outline"></ha-icon>
                <span>${i.gallery.settings}</span>
              </span>
            </ha-button>
            <ha-button
              class="dashboard-import-button"
              appearance="plain"
              title=${i.gallery.importTitle}
              @click=${this.importFile}
            >
              <span class="dashboard-new-button-label">
                <ha-icon icon="mdi:upload"></ha-icon>
                <span>${i.gallery.importDashboard}</span>
              </span>
            </ha-button>
            <ha-button
              class="dashboard-new-button"
              appearance="filled"
              aria-label=${i.gallery.newDashboard}
              @click=${() => W(this, "dashboard-new")}
            >
              <span class="dashboard-new-button-label">
                <ha-icon icon="mdi:plus"></ha-icon>
                <span>${i.gallery.newDashboard}</span>
              </span>
            </ha-button>
          </div>
        </header>
        ${this.renderError(this.error)} ${this.renderError(this.failureOnPage)}
        <section
          class="dashboard-library-tools"
          aria-label=${i.gallery.filters}
        >
          <label class="dashboard-search">
            <ha-icon icon="mdi:magnify"></ha-icon>
            <input
              type="search"
              aria-label=${i.gallery.search}
              placeholder=${i.gallery.searchPlaceholder}
              .value=${this.searchText}
              @input=${this.onSearchInput}
            />
          </label>
          <label class="dashboard-sort">
            <span>${i.gallery.sort}</span>
            <select
              aria-label=${i.gallery.sortDashboards}
              .value=${this.sort}
              @change=${this.onSortChange}
            >
              <option value="updated">${i.gallery.sortUpdated}</option>
              <option value="name">${i.gallery.sortName}</option>
            </select>
          </label>
        </section>
        <section
          class="dashboard-grid"
          aria-label=${i.gallery.savedDashboards}
        >
          <button
            class="dashboard-add-card"
            aria-label=${i.gallery.addDashboard}
            @click=${() => W(this, "dashboard-new")}
          >
            <ha-icon icon="mdi:plus"></ha-icon>
            <strong>${i.gallery.newDashboard}</strong>
          </button>
          ${t.map((e) => this.renderBrokenCard(e))}
          ${e.map((e) => this.renderCard(e))}
          ${e.length + t.length === 0 ? I`
                  <div class="dashboard-no-results">
                    <ha-icon icon="mdi:magnify"></ha-icon>
                    <strong>${i.gallery.noResults}</strong>
                    <span>${i.gallery.noResultsHint}</span>
                  </div>
                ` : L}
        </section>
      </main>
      ${this.renderSettingsDialog()} ${this.renderDeleteDialog()}
      ${this.renderBrokenDialog()}
    `;
	}
};
J([B({ attribute: !1 })], Z.prototype, "dashboards", void 0), J([B({ attribute: !1 })], Z.prototype, "brokenDashboards", void 0), J([B({ attribute: !1 })], Z.prototype, "hass", void 0), J([B()], Z.prototype, "error", void 0), J([B({ attribute: !1 })], Z.prototype, "failure", void 0), J([B({ type: Boolean })], Z.prototype, "saving", void 0), J([B()], Z.prototype, "dialog", void 0), J([B({ attribute: !1 })], Z.prototype, "draft", void 0), J([B({ attribute: !1 })], Z.prototype, "deleting", void 0), J([V()], Z.prototype, "searchText", void 0), J([V()], Z.prototype, "sort", void 0), J([V()], Z.prototype, "menuDashboardId", void 0), J([V()], Z.prototype, "brokenDashboardId", void 0), Z = J([z("ods-gallery")], Z);
//#endregion
<<<<<<< HEAD
//#region src/ods-layout-picker.ts
var X_ = {
	width: 56,
	height: 40
}, Z_ = 3, Q_ = 22, $_ = (e) => {
	let t = Math.min(X_.width / e.width, X_.height / e.height);
	return {
		width: Math.round(Math.max(e.width * t, Q_)),
		height: Math.round(Math.max(e.height * t, Q_))
	};
}, ev = class extends R {
=======
//#region node_modules/lit-html/directive-helpers.js
var { I: M_ } = vl, N_ = (e) => e, P_ = () => document.createComment(""), F_ = (e, t, n) => {
	let r = e._$AA.parentNode, i = t === void 0 ? e._$AB : t._$AA;
	if (n === void 0) n = new M_(r.insertBefore(P_(), i), r.insertBefore(P_(), i), e, e.options);
	else {
		let t = n._$AB.nextSibling, a = n._$AM, o = a !== e;
		if (o) {
			let t;
			n._$AQ?.(e), n._$AM = e, n._$AP !== void 0 && (t = e._$AU) !== a._$AU && n._$AP(t);
		}
		if (t !== i || o) {
			let e = n._$AA;
			for (; e !== t;) {
				let t = N_(e).nextSibling;
				N_(r).insertBefore(e, i), e = t;
			}
		}
	}
	return n;
}, I_ = (e, t, n = e) => (e._$AI(t, n), e), L_ = {}, R_ = (e, t = L_) => e._$AH = t, z_ = (e) => e._$AH, B_ = (e) => {
	e._$AR(), e._$AA.remove();
}, V_ = (e, t, n) => {
	let r = /* @__PURE__ */ new Map();
	for (let i = t; i <= n; i++) r.set(e[i], i);
	return r;
}, H_ = Ol(class extends kl {
	constructor(e) {
		if (super(e), e.type !== Dl.CHILD) throw Error("repeat() can only be used in text expressions");
	}
	dt(e, t, n) {
		let r;
		n === void 0 ? n = t : t !== void 0 && (r = t);
		let i = [], a = [], o = 0;
		for (let t of e) i[o] = r ? r(t, o) : o, a[o] = n(t, o), o++;
		return {
			values: a,
			keys: i
		};
	}
	render(e, t, n) {
		return this.dt(e, t, n).values;
	}
	update(e, [t, n, r]) {
		let i = z_(e), { values: a, keys: o } = this.dt(t, n, r);
		if (!Array.isArray(i)) return this.ut = o, a;
		let s = this.ut ??= [], c = [], l, u, d = 0, f = i.length - 1, p = 0, m = a.length - 1;
		for (; d <= f && p <= m;) if (i[d] === null) d++;
		else if (i[f] === null) f--;
		else if (s[d] === o[p]) c[p] = I_(i[d], a[p]), d++, p++;
		else if (s[f] === o[m]) c[m] = I_(i[f], a[m]), f--, m--;
		else if (s[d] === o[m]) c[m] = I_(i[d], a[m]), F_(e, c[m + 1], i[d]), d++, m--;
		else if (s[f] === o[p]) c[p] = I_(i[f], a[p]), F_(e, i[d], i[f]), f--, p++;
		else if (l === void 0 && (l = V_(o, p, m), u = V_(s, d, f)), l.has(s[d])) {
			if (l.has(s[f])) {
				let t = u.get(o[p]), n = t === void 0 ? null : i[t];
				if (n === null) {
					let t = F_(e, i[d]);
					I_(t, a[p]), c[p] = t;
				} else c[p] = I_(n, a[p]), F_(e, i[d], n), i[t] = null;
				p++;
			} else B_(i[f]), f--;
		} else B_(i[d]), d++;
		for (; p <= m;) {
			let t = F_(e, c[m + 1]);
			I_(t, a[p]), c[p++] = t;
		}
		for (; d <= f;) {
			let e = i[d++];
			e !== null && B_(e);
		}
		return this.ut = o, R_(e, c), il;
	}
}), U_ = {
	width: 56,
	height: 40
}, W_ = 3, G_ = 22, K_ = (e) => {
	let t = Math.min(U_.width / e.width, U_.height / e.height);
	return {
		width: Math.round(Math.max(e.width * t, G_)),
		height: Math.round(Math.max(e.height * t, G_))
	};
}, q_ = class extends R {
>>>>>>> origin/studio_v2
	constructor(...e) {
		super(...e), this.focusedId = "";
	}
	static {
		this.styles = [G, F`
      :host {
        display: block;
      }
      .layouts {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(70px, 1fr));
        gap: var(--ha-space-2, 8px);
      }
      button {
        min-width: 0;
        display: grid;
        grid-template-rows: 40px auto;
        justify-items: center;
        gap: 5px;
        padding: 7px 4px;
        border: 1px solid var(--studio-border);
        border-radius: 9px;
        background: var(--studio-surface);
        color: var(--studio-text);
        font-size: 11px;
        line-height: 1.25;
        overflow-wrap: anywhere;
      }
      button:hover {
        border-color: var(--studio-accent);
      }
      button:focus-visible {
        outline: 2px solid var(--studio-accent);
        outline-offset: 2px;
      }
      button[aria-checked="true"] {
        border-color: var(--studio-accent);
        box-shadow: inset 0 0 0 1px var(--studio-accent);
        background: var(--studio-accent-soft);
      }
      svg {
        align-self: center;
      }
      rect {
        fill: color-mix(in srgb, var(--studio-text) 16%, transparent);
        stroke: var(--studio-muted);
      }
      button[aria-checked="true"] rect {
        fill: color-mix(in srgb, var(--studio-accent) 35%, transparent);
        stroke: var(--studio-accent);
      }
    `];
	}
	get offered() {
<<<<<<< HEAD
		return Qp(this.space, this.layout.gap, this.layout);
=======
		return qp(this.space, this.layout.gap, this.layout);
>>>>>>> origin/studio_v2
	}
	tabStop(e, t) {
		let n = e.map(({ id: e }) => e);
		return [this.focusedId, t].find((e) => e && n.includes(e)) ?? n[0];
	}
	onFocus(e) {
		this.focusedId = e;
	}
	onFocusOut(e) {
		let t = e.relatedTarget;
		t instanceof Node && this.renderRoot.contains(t) || (this.focusedId = "");
	}
	stepOf(e) {
		let t = getComputedStyle(this).direction === "rtl" ? -1 : 1;
		return {
			ArrowRight: t,
			ArrowLeft: -t,
			ArrowDown: 1,
			ArrowUp: -1
		}[e] ?? 0;
	}
	onKeyDown(e) {
		if (e.altKey || e.ctrlKey || e.metaKey) return;
		let t = [...this.renderRoot.querySelectorAll("button")], n = t.findIndex((e) => e.matches(":focus")), r = this.stepOf(e.key), i;
		e.key === "Home" ? i = t[0] : e.key === "End" ? i = t.at(-1) : r !== 0 && (i = t[(n + r + t.length) % t.length]), i && (e.preventDefault(), i.focus());
	}
	pick(e) {
		W(this, "ready-made-pick", { layout: e });
	}
	renderRegion(e, t, n) {
<<<<<<< HEAD
		let r = (n.width + Z_) / t.columns, i = (n.height + Z_) / t.rows;
=======
		let r = (n.width + W_) / t.columns, i = (n.height + W_) / t.rows;
>>>>>>> origin/studio_v2
		return rl`
      <rect
        x=${e.column * r + .5}
        y=${e.row * i + .5}
<<<<<<< HEAD
        width=${e.columnSpan * r - Z_ - 1}
        height=${e.rowSpan * i - Z_ - 1}
=======
        width=${e.columnSpan * r - W_ - 1}
        height=${e.rowSpan * i - W_ - 1}
>>>>>>> origin/studio_v2
        rx="2"
      ></rect>
    `;
	}
	renderPicture(e) {
<<<<<<< HEAD
		let t = $_(this.space);
=======
		let t = K_(this.space);
>>>>>>> origin/studio_v2
		return I`
      <svg width=${t.width} height=${t.height} aria-hidden="true">
        ${e.regions.map((n) => this.renderRegion(n, e, t))}
      </svg>
    `;
	}
	renderLayout(e, t, n) {
		return I`
      <button
        type="button"
        role="radio"
        data-layout=${e.id}
        aria-checked=${t ? "true" : "false"}
        tabindex=${n ? "0" : "-1"}
        @focus=${() => this.onFocus(e.id)}
        @click=${() => this.pick(e)}
      >
        ${this.renderPicture(e)}
<<<<<<< HEAD
        <span>${qp(e.id)}</span>
=======
        <span>${Hp(e.id)}</span>
>>>>>>> origin/studio_v2
      </button>
    `;
	}
	render() {
<<<<<<< HEAD
		let { offered: e } = this, t = Yp(this.layout)?.id, n = this.tabStop(e, t);
=======
		let { offered: e } = this, t = Wp(this.layout)?.id, n = this.tabStop(e, t);
>>>>>>> origin/studio_v2
		return I`
      <div
        class="layouts"
        role="radiogroup"
        aria-label=${i.basic.readyMadeHeading}
        @keydown=${this.onKeyDown}
        @focusout=${this.onFocusOut}
      >
<<<<<<< HEAD
        ${qh(e, ({ id: e }) => e, (e) => this.renderLayout(e, e.id === t, e.id === n))}
=======
        ${H_(e, ({ id: e }) => e, (e) => this.renderLayout(e, e.id === t, e.id === n))}
>>>>>>> origin/studio_v2
      </div>
    `;
	}
};
<<<<<<< HEAD
J([B({ attribute: !1 })], ev.prototype, "space", void 0), J([B({ attribute: !1 })], ev.prototype, "layout", void 0), J([V()], ev.prototype, "focusedId", void 0), ev = J([z("ods-layout-picker")], ev);
//#endregion
//#region src/ods-layout-panel.ts
var tv = (e) => e === "columns" || e === "rows" || e === "gap", nv = "padding", rv = 1024, iv = class extends R {
	constructor(...e) {
		super(...e), this.hasWidgets = !1;
	}
=======
q([B({ attribute: !1 })], q_.prototype, "space", void 0), q([B({ attribute: !1 })], q_.prototype, "layout", void 0), q([V()], q_.prototype, "focusedId", void 0), q_ = q([z("ods-layout-picker")], q_);
//#endregion
//#region src/ods-layout-panel.ts
var J_ = (e) => e === "columns" || e === "rows" || e === "gap", Y_ = "padding", X_ = 1024, Z_ = class extends R {
>>>>>>> origin/studio_v2
	static {
		this.styles = [
			G,
			K,
			F`
      :host {
        display: contents;
      }
      .toolbox {
        min-width: 0;
        min-height: 0;
        display: flex;
        flex-direction: column;
        overflow: auto;
        border-inline-end: 1px solid var(--studio-border);
        background: var(--studio-surface);
      }
      .panel-title {
        min-height: 58px;
        display: flex;
        align-items: center;
        padding: 11px 12px;
      }
      .panel-title h2 {
        margin: 1px 0 0;
        font-size: 15px;
      }
      .section {
        display: grid;
        gap: var(--ha-space-2, 8px);
        padding: var(--ha-space-1, 4px) var(--ha-space-3, 12px)
          var(--ha-space-4, 16px);
      }
      .section h3 {
        margin: 0;
        color: var(--studio-muted);
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.06em;
        text-transform: uppercase;
      }
      .fields {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: var(--ha-space-2, 8px);
      }
      p {
        margin: 0;
        color: var(--studio-muted);
        font-size: 12px;
        line-height: 1.45;
      }
      .count {
        color: var(--studio-text);
        font-weight: 600;
      }
    `
		];
	}
	withinLimits(e, t) {
		let { minLines: n, maxLines: r, maxGap: i } = this.limits, [a, o] = e === "gap" ? [0, i] : [n, r];
		return b(Math.round(t), a, o);
	}
	onFieldChange(e) {
		e.stopPropagation();
		let { key: t, value: n } = e.detail, r = Number(n);
<<<<<<< HEAD
		Number.isFinite(r) && (tv(t) && W(this, "grid-change", { [t]: r }), t === nv && W(this, "display-number-change", {
			key: nv,
=======
		e.target instanceof Xh && e.target.showValue(), !(n === "" || !Number.isFinite(r)) && (J_(t) && U(this, "grid-change", { [t]: this.withinLimits(t, r) }), t === Y_ && U(this, "display-number-change", {
			key: Y_,
>>>>>>> origin/studio_v2
			value: r
		}));
	}
	renderField(e, t, n, r, i) {
		return I`
      <ods-property-field
        .label=${n}
        .fieldKey=${e}
        .value=${t}
        .min=${r}
        .max=${i}
        @field-change=${this.onFieldChange}
      ></ods-property-field>
    `;
	}
	renderReadyMade() {
		return I`
      <div class="section">
        <h3>${i.basic.readyMadeHeading}</h3>
        <ods-layout-picker
          .space=${this.display}
          .layout=${this.layout}
        ></ods-layout-picker>
      </div>
    `;
	}
	renderGrid() {
		let { minLines: e, maxLines: t, maxGap: n } = this.limits, { padding: r } = this.display;
		return I`
      <div class="section">
        <h3>${i.basic.gridHeading}</h3>
        <div class="fields">
          ${this.renderField("columns", this.layout.columns, i.basic.columns, e, t)}
          ${this.renderField("rows", this.layout.rows, i.basic.rows, e, t)}
          ${this.renderField("gap", this.layout.gap, i.basic.gap, 0, n)}
<<<<<<< HEAD
          ${this.renderField(nv, r, i.fields.padding, 0, rv)}
=======
          ${this.renderField(Y_, r, i.fields.padding, 0, X_)}
>>>>>>> origin/studio_v2
        </div>
      </div>
    `;
	}
	renderRegions() {
		return I`
      <div class="section">
        <h3>${i.basic.regionsHeading}</h3>
        <span class="count">
          ${i.basic.regionCount(this.layout.regions.length)}
        </span>
        <p>${i.basic.regionsHint}</p>
      </div>
    `;
	}
	render() {
		return !this.layout || !this.limits ? L : I`
      <aside class="toolbox">
        <div class="panel-title">
          <div>
            <span class="eyebrow">${i.basic.layoutTitle}</span>
            <h2>${i.basic.layoutHeading}</h2>
          </div>
        </div>
        ${this.renderReadyMade()} ${this.renderGrid()} ${this.renderRegions()}
      </aside>
    `;
	}
};
<<<<<<< HEAD
J([B({ attribute: !1 })], iv.prototype, "layout", void 0), J([B({ attribute: !1 })], iv.prototype, "limits", void 0), J([B({ attribute: !1 })], iv.prototype, "display", void 0), J([B({ type: Boolean })], iv.prototype, "hasWidgets", void 0), iv = J([z("ods-layout-panel")], iv);
//#endregion
//#region src/ods-settings-fonts.ts
var av = 6, ov = (e, t) => {
	let n = of(e);
	return (n ? i.settings.fonts.errors[n] : void 0) ?? U(e, t);
}, sv = class extends R {
=======
q([B({ attribute: !1 })], Z_.prototype, "layout", void 0), q([B({ attribute: !1 })], Z_.prototype, "limits", void 0), q([B({ attribute: !1 })], Z_.prototype, "display", void 0), Z_ = q([z("ods-layout-panel")], Z_);
//#endregion
//#region src/ods-settings-fonts.ts
var Q_ = 6, $_ = (e, t) => {
	let n = of(e);
	return (n ? i.settings.fonts.errors[n] : void 0) ?? af(e, t);
}, ev = class extends R {
>>>>>>> origin/studio_v2
	constructor(...e) {
		super(...e), this.fonts = [], this.error = "", this.busy = !1, this.dragging = !1;
	}
	static {
		this.styles = [
			G,
			K,
			F`
      :host {
        display: block;
      }
      .drop {
        display: flex;
        align-items: center;
        gap: 14px;
        margin-bottom: 18px;
        padding: 14px 16px;
        border: 1px dashed var(--studio-border);
        border-radius: 12px;
        background: var(--studio-surface);
      }
      .drop.over {
        border-color: var(--studio-accent);
        background: var(--studio-accent-soft);
      }
      .drop .hint {
        flex: 1;
        color: var(--studio-muted);
        font-size: 12px;
      }
      .drop .hint strong {
        display: block;
        color: var(--studio-text);
        font-size: 13px;
      }
      .list {
        display: grid;
        gap: 10px;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .font {
        display: grid;
        grid-template-columns: 300px minmax(0, 1fr) auto;
        align-items: center;
        gap: 16px;
        padding: 12px 16px;
        border: 1px solid var(--studio-border);
        border-radius: 12px;
        background: var(--studio-surface);
      }
      .font ods-font-sample {
        --ods-sample-size: 26px;
      }
      .font .family {
        display: block;
        overflow: hidden;
        font-size: 14px;
        font-weight: 600;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .font .file {
        display: block;
        color: var(--studio-muted);
        font: 11px var(--code-font-family, monospace);
      }
      .chips {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-top: 6px;
      }
      .chip {
        padding: 2px 8px;
        border-radius: 999px;
        background: var(--secondary-background-color, #eef1f2);
        color: var(--studio-muted);
        font-size: 11px;
      }
      .chip.used {
        background: var(--studio-accent-soft);
        color: var(--studio-text);
      }
      ha-alert {
        display: block;
        margin-bottom: 14px;
      }
      @media (max-width: 760px) {
        .font {
          grid-template-columns: minmax(0, 1fr) auto;
        }
        .font ods-font-sample {
          grid-column: 1 / -1;
        }
      }
    `
		];
	}
	connectedCallback() {
		super.connectedCallback(), this.refresh();
	}
	async refresh() {
		if (this.hass) try {
			this.show(await Xf(this.hass));
		} catch (e) {
			this.error = U(e, i.settings.fonts.loadFailed);
		}
	}
	willUpdate(e) {
		e.has("hass") && this.fonts.length === 0 && this.refresh();
	}
	show(e) {
		this.fonts = e, tp(e);
	}
	async installFile(e) {
		if (this.hass) {
			if (!uf(e.name)) {
				this.error = i.settings.fonts.notFontFile(e.name);
				return;
			}
			if (e.size > 2097152) {
				this.error = i.settings.fonts.errors.invalid_size;
				return;
			}
			try {
				let t = await df(e);
				this.show(await Zf(this.hass, e.name, t));
			} catch (e) {
<<<<<<< HEAD
				this.error = ov(e, i.settings.fonts.installFailed);
=======
				this.error = $_(e, i.settings.fonts.installFailed);
>>>>>>> origin/studio_v2
			}
		}
	}
	async installFiles(e) {
		if (!(!e || this.busy)) {
			this.error = "", this.busy = !0;
			for (let t of Array.from(e)) await this.installFile(t);
			this.busy = !1;
		}
	}
	onFilesChosen(e) {
		let t = e.target;
		t instanceof HTMLInputElement && this.installFiles(t.files).then(() => {
			t.value = "";
		});
	}
	chooseFiles() {
		this.renderRoot.querySelector("input[type=file]")?.click();
	}
	onDragOver(e) {
		e.preventDefault(), this.dragging = !0;
	}
	onDragLeave() {
		this.dragging = !1;
	}
	onDrop(e) {
		e.preventDefault(), this.dragging = !1, this.installFiles(e.dataTransfer?.files ?? null);
	}
	askToRemove(e) {
		this.removing = e;
	}
	cancelRemoval() {
		this.removing = void 0;
	}
	async confirmRemoval() {
		let e = this.removing;
		if (this.removing = void 0, !(!e || !this.hass)) {
			this.error = "";
			try {
				this.show(await Qf(this.hass, e.name, !0));
			} catch (e) {
<<<<<<< HEAD
				this.error = ov(e, i.settings.fonts.removeFailed);
=======
				this.error = $_(e, i.settings.fonts.removeFailed);
>>>>>>> origin/studio_v2
			}
		}
	}
	removalBody(e) {
		if (e.usedBy.length === 0) return i.settings.fonts.removeUnusedBody;
<<<<<<< HEAD
		let t = e.usedBy.slice(0, av).map((e) => e.name).join(", "), n = e.usedBy.length - av;
=======
		let t = e.usedBy.slice(0, Q_).map((e) => e.name).join(", "), n = e.usedBy.length - Q_;
>>>>>>> origin/studio_v2
		return i.settings.fonts.removeUsedBody(e.usedBy.length, n > 0 ? `${t}, +${n}` : t);
	}
	renderDrop() {
		return I`
      <div
        class="drop ${this.dragging ? "over" : ""}"
        @dragover=${this.onDragOver}
        @dragleave=${this.onDragLeave}
        @drop=${this.onDrop}
      >
        <ha-icon icon="mdi:file-upload-outline"></ha-icon>
        <span class="hint">
          <strong>${i.settings.fonts.dropHint}</strong>
          ${i.settings.fonts.limit(ff(lf))}
        </span>
        <ha-button
          appearance="filled"
          .disabled=${this.busy}
          @click=${this.chooseFiles}
        >
          ${this.busy ? i.settings.fonts.installing : i.settings.fonts.install}
        </ha-button>
        <input
          type="file"
          accept=${cf}
          multiple
          hidden
          aria-label=${i.settings.fonts.install}
          @change=${this.onFilesChosen}
        />
      </div>
    `;
	}
	renderUsage(e) {
		return e.usedBy.length === 0 ? I`
        <span class="chip">${i.settings.fonts.unused}</span>
      ` : I`
      <span class="chip used" title=${e.usedBy.map((e) => e.name).join(", ")}>
        ${i.settings.fonts.usedIn(e.usedBy.length)}
      </span>
    `;
	}
	renderAction(e) {
		if (e.bundled) return I`
        <span class="chip">${i.settings.fonts.bundled}</span>
      `;
		let t = i.settings.fonts.remove(e.name);
		return I`
      <button
        type="button"
        class="icon-button"
        title=${t}
        aria-label=${t}
        @click=${() => this.askToRemove(e)}
      >
        <ha-icon icon="mdi:delete-outline"></ha-icon>
      </button>
    `;
	}
	renderFont(e) {
		return I`
      <li class="font" data-font=${e.name}>
        <ods-font-sample .hass=${this.hass} .font=${e}></ods-font-sample>
        <div>
          <span class="family">${e.family} ${e.style}</span>
          <span class="file">${e.name} · ${ff(e.size)}</span>
          <div class="chips">${this.renderUsage(e)}</div>
        </div>
        ${this.renderAction(e)}
      </li>
    `;
	}
	renderError() {
		return this.error ? I`
      <ha-alert alert-type="error">${this.error}</ha-alert>
    ` : L;
	}
	renderRemoval() {
		let e = this.removing;
		return e ? I`
      <ods-confirm-dialog
        .eyebrow=${i.settings.fonts.eyebrow}
        .heading=${i.settings.fonts.removeTitle(e.name)}
        .body=${this.removalBody(e)}
        .confirmLabel=${i.settings.fonts.removeAction}
        @confirm-cancel=${this.cancelRemoval}
        @confirm-accept=${this.confirmRemoval}
      ></ods-confirm-dialog>
    ` : L;
	}
	render() {
		return I`
      ${this.renderError()} ${this.renderDrop()}
      <ul class="list" aria-label=${i.settings.fonts.list}>
        ${this.fonts.map((e) => this.renderFont(e))}
      </ul>
      ${this.renderRemoval()}
    `;
	}
};
<<<<<<< HEAD
J([B({ attribute: !1 })], sv.prototype, "hass", void 0), J([V()], sv.prototype, "fonts", void 0), J([V()], sv.prototype, "error", void 0), J([V()], sv.prototype, "busy", void 0), J([V()], sv.prototype, "dragging", void 0), J([V()], sv.prototype, "removing", void 0), sv = J([z("ods-settings-fonts")], sv);
//#endregion
//#region src/settings-stats.ts
var cv = (e) => {
=======
q([B({ attribute: !1 })], ev.prototype, "hass", void 0), q([V()], ev.prototype, "fonts", void 0), q([V()], ev.prototype, "error", void 0), q([V()], ev.prototype, "busy", void 0), q([V()], ev.prototype, "dragging", void 0), q([V()], ev.prototype, "removing", void 0), ev = q([z("ods-settings-fonts")], ev);
//#endregion
//#region src/settings-stats.ts
var tv = (e) => {
>>>>>>> origin/studio_v2
	let t = /* @__PURE__ */ new Map();
	for (let n of e) for (let e of O(n.items)) {
		if (e.kind !== "widget") continue;
		let n = e.widget.type;
		t.set(n, (t.get(n) ?? 0) + 1);
	}
	return t;
<<<<<<< HEAD
}, lv = (e, t) => {
	let n = new Map(t.map((e) => [e.id, e.name])), r = [...cv(e)].map(([e, t]) => ({
=======
}, nv = (e, t) => {
	let n = new Map(t.map((e) => [e.id, e.name])), r = [...tv(e)].map(([e, t]) => ({
>>>>>>> origin/studio_v2
		id: e,
		name: n.get(e) ?? e,
		count: t
	})).sort((e, t) => t.count - e.count || e.name.localeCompare(t.name));
	return {
		dashboards: e.length,
		elements: e.reduce((e, t) => e + O(t.items).length, 0),
		widgetUse: r
	};
<<<<<<< HEAD
}, uv = class extends R {
=======
}, rv = class extends R {
>>>>>>> origin/studio_v2
	constructor(...e) {
		super(...e), this.dashboards = [], this.widgets = [], this.fontCount = 0;
	}
	static {
		this.styles = [G, F`
      :host {
        display: block;
      }
      .tiles {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
        gap: 12px;
        margin: 0 0 24px;
        padding: 0;
        list-style: none;
      }
      .tile {
        padding: 16px 18px;
        border: 1px solid var(--studio-border);
        border-radius: 12px;
        background: var(--studio-surface);
      }
      .tile strong {
        display: block;
        font-size: 30px;
        letter-spacing: -0.02em;
        line-height: 1.1;
      }
      .tile span {
        color: var(--studio-muted);
        font-size: 12px;
      }
      h2 {
        margin: 0 0 12px;
        font-size: 15px;
      }
      .use {
        display: grid;
        gap: 8px;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .use li {
        display: grid;
        grid-template-columns: minmax(110px, 200px) 1fr auto;
        align-items: center;
        gap: 12px;
        font-size: 13px;
      }
      .bar {
        height: 8px;
        border-radius: 4px;
        background: var(--studio-accent);
      }
      .count {
        color: var(--studio-muted);
        font-size: 12px;
      }
      .none {
        color: var(--studio-muted);
        font-size: 13px;
      }
    `];
	}
	renderTile(e, t) {
		return I`
      <li class="tile">
        <strong>${t}</strong>
        <span>${e}</span>
      </li>
    `;
	}
	renderUse(e, t) {
		return I`
      <li data-widget=${e.id}>
        <span>${e.name}</span>
        <span
          class="bar"
          style=${H({ width: `${e.count / t * 100}%` })}
        ></span>
        <span class="count">${i.settings.overview.times(e.count)}</span>
      </li>
    `;
	}
	renderWidgetUse(e) {
		if (e.length === 0) return I`
        <p class="none">${i.settings.overview.noneUsed}</p>
      `;
		let t = e[0].count;
		return I`
      <ul class="use">
        ${e.map((e) => this.renderUse(e, t))}
      </ul>
    `;
	}
	render() {
<<<<<<< HEAD
		let e = lv(this.dashboards, this.widgets), t = i.settings.overview;
=======
		let e = nv(this.dashboards, this.widgets), t = i.settings.overview;
>>>>>>> origin/studio_v2
		return I`
      <ul class="tiles">
        ${this.renderTile(t.dashboards, e.dashboards)}
        ${this.renderTile(t.elements, e.elements)}
        ${this.renderTile(t.widgetsInstalled, this.widgets.length)}
        ${this.renderTile(t.fontsInstalled, this.fontCount)}
      </ul>
      <h2>${t.mostUsed}</h2>
      ${this.renderWidgetUse(e.widgetUse)}
    `;
	}
};
<<<<<<< HEAD
J([B({ attribute: !1 })], uv.prototype, "dashboards", void 0), J([B({ attribute: !1 })], uv.prototype, "widgets", void 0), J([B({ type: Number })], uv.prototype, "fontCount", void 0), uv = J([z("ods-settings-overview")], uv);
//#endregion
//#region src/ods-settings-widgets.ts
var dv = class extends R {
=======
q([B({ attribute: !1 })], rv.prototype, "dashboards", void 0), q([B({ attribute: !1 })], rv.prototype, "widgets", void 0), q([B({ type: Number })], rv.prototype, "fontCount", void 0), rv = q([z("ods-settings-overview")], rv);
//#endregion
//#region src/ods-settings-widgets.ts
var iv = class extends R {
>>>>>>> origin/studio_v2
	constructor(...e) {
		super(...e), this.widgets = [], this.errors = [];
	}
	static {
		this.styles = [
			G,
			K,
			F`
      :host {
        display: block;
      }
      .toolbar {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 10px;
        margin-bottom: 16px;
      }
      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
        gap: 14px;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .widget {
        display: grid;
        align-content: start;
        gap: 8px;
        padding: 12px 12px 14px;
        border: 1px solid var(--studio-border);
        border-radius: 13px;
        background: var(--studio-surface);
      }
      /* Every preview is shown in the same area, whatever size the picture is. */
      .picture {
        position: relative;
        aspect-ratio: 5 / 3;
        overflow: hidden;
        border-radius: 9px;
        background: var(--secondary-background-color, #eef1f2);
      }
      .picture img {
        position: absolute;
        inset: 10px;
        margin: auto;
        max-width: calc(100% - 20px);
        max-height: calc(100% - 20px);
        border-radius: 4px;
        background: #fff;
        box-shadow: 0 1px 4px rgba(0, 0, 0, 0.18);
      }
      .picture ha-icon {
        position: absolute;
        inset: 0;
        margin: auto;
        width: 44px;
        height: 44px;
        color: var(--studio-muted);
        --mdc-icon-size: 44px;
      }
      .widget .title {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 0 4px;
        font-size: 14px;
        font-weight: 600;
      }
      .widget .title ha-icon {
        color: var(--studio-accent);
      }
      .widget p {
        margin: 0;
        padding: 0 4px;
        color: var(--studio-muted);
        font-size: 12px;
        line-height: 1.45;
      }
      .meta {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        padding: 0 4px;
      }
      .chip {
        padding: 2px 8px;
        border-radius: 999px;
        background: var(--secondary-background-color, #eef1f2);
        color: var(--studio-muted);
        font-size: 11px;
      }
      .soon {
        padding: 2px 8px;
        border-radius: 999px;
        background: var(--studio-accent-soft);
        color: var(--studio-text);
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.04em;
        text-transform: uppercase;
      }
      ha-alert {
        display: block;
        margin-bottom: 14px;
      }
    `
		];
	}
	reload() {
		W(this, "widgets-reload");
	}
	renderPicture(e) {
		return e.preview ? I`
      <div class="picture">
        <img
          src=${e.preview}
          alt=${e.name}
          loading="lazy"
          decoding="async"
        />
      </div>
    ` : I`
        <div class="picture" title=${i.settings.widgets.noPreview}>
          <ha-icon icon=${e.icon}></ha-icon>
        </div>
      `;
	}
	renderWidget(e) {
		let { width: t, height: n } = e.layout.defaultSize, r = e.builtin ? i.settings.widgets.builtin : i.settings.widgets.custom;
		return I`
      <li class="widget" data-widget=${e.id}>
        ${this.renderPicture(e)}
        <span class="title">
          <ha-icon icon=${e.icon}></ha-icon>
          ${e.name}
        </span>
        <p>${e.description}</p>
        <div class="meta">
          <span class="chip">${e.category}</span>
          <span class="chip">${r}</span>
          <span class="chip">
            ${i.settings.widgets.version(e.version)}
          </span>
          <span class="chip" title=${i.settings.widgets.defaultSize}>
            ${i.common.size(t, n)}
          </span>
        </div>
      </li>
    `;
	}
	renderErrors() {
		return this.errors.length === 0 ? L : I`
      <ha-alert alert-type="warning" title=${i.settings.widgets.errors}>
        ${this.errors.map((e) => I`
            <div>
              <strong>${e.folder}</strong>
              : ${e.message}
            </div>
          `)}
      </ha-alert>
    `;
	}
	render() {
		return I`
      <div class="toolbar">
        <span class="soon">${i.settings.soon}</span>
        <ha-button appearance="plain" disabled>
          <ha-icon slot="start" icon="mdi:package-variant-plus"></ha-icon>
          ${i.settings.widgets.upload}
        </ha-button>
        <ha-button appearance="plain" @click=${this.reload}>
          <ha-icon slot="start" icon="mdi:refresh"></ha-icon>
          ${i.settings.widgets.reload}
        </ha-button>
      </div>
      ${this.renderErrors()}
      <ul class="grid" aria-label=${i.settings.widgets.list}>
        ${this.widgets.map((e) => this.renderWidget(e))}
      </ul>
    `;
	}
};
<<<<<<< HEAD
J([B({ attribute: !1 })], dv.prototype, "widgets", void 0), J([B({ attribute: !1 })], dv.prototype, "errors", void 0), dv = J([z("ods-settings-widgets")], dv);
//#endregion
//#region src/ods-settings.ts
var fv = () => ({
=======
q([B({ attribute: !1 })], iv.prototype, "widgets", void 0), q([B({ attribute: !1 })], iv.prototype, "errors", void 0), iv = q([z("ods-settings-widgets")], iv);
//#endregion
//#region src/ods-settings.ts
var av = () => ({
>>>>>>> origin/studio_v2
	overview: {
		text: i.settings.about.overview,
		abilities: []
	},
	fonts: {
		text: i.settings.about.fonts,
		abilities: [
			{ label: i.settings.abilities.install },
			{ label: i.settings.abilities.preview },
			{ label: i.settings.abilities.remove }
		]
	},
	widgets: {
		text: i.settings.about.widgets,
		abilities: [
			{ label: i.settings.abilities.reload },
			{
				label: i.settings.abilities.add,
				soon: !0
			},
			{
				label: i.settings.abilities.remove,
				soon: !0
			},
			{
				label: i.settings.abilities.switch,
				soon: !0
			}
		]
	}
<<<<<<< HEAD
}), pv = () => [
=======
}), ov = () => [
>>>>>>> origin/studio_v2
	{
		id: "overview",
		label: i.settings.tabs.overview,
		icon: "mdi:view-dashboard-outline"
	},
	{
		id: "fonts",
		label: i.settings.tabs.fonts,
		icon: "mdi:format-font"
	},
	{
		id: "widgets",
		label: i.settings.tabs.widgets,
		icon: "mdi:widgets-outline"
	}
<<<<<<< HEAD
], mv = class extends R {
=======
], sv = class extends R {
>>>>>>> origin/studio_v2
	constructor(...e) {
		super(...e), this.dashboards = [], this.widgets = [], this.widgetErrors = [], this.tab = "overview", this.fontCount = 0;
	}
	static {
		this.styles = [
			G,
			K,
			F`
      :host {
        display: contents;
      }
      .settings {
        height: 100%;
        overflow: auto;
        padding: clamp(22px, 4vw, 48px);
        background: var(--primary-background-color, #f5f7f8);
      }
      header,
      nav,
      .body {
        width: min(1180px, 100%);
        margin-inline: auto;
      }
      header {
        display: flex;
        align-items: center;
        gap: 14px;
        margin-bottom: 22px;
      }
      header h1 {
        margin: 0;
        font-size: 25px;
        letter-spacing: -0.025em;
      }
      header p {
        margin: 5px 0 0;
        color: var(--studio-muted);
        font-size: 12px;
      }
      nav {
        display: flex;
        gap: 4px;
        margin-bottom: 22px;
        border-bottom: 1px solid var(--studio-border);
      }
      nav button {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 10px 14px;
        border: 0;
        border-bottom: 2px solid transparent;
        background: transparent;
        color: var(--studio-muted);
        font-size: 13px;
        font-weight: 600;
      }
      nav button:hover {
        color: var(--studio-text);
      }
      nav button[aria-selected="true"] {
        border-bottom-color: var(--studio-accent);
        color: var(--studio-text);
      }
      .about {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px 10px;
        margin-bottom: 18px;
      }
      .about p {
        flex: 1 1 360px;
        margin: 0;
        color: var(--studio-muted);
        font-size: 13px;
        line-height: 1.5;
      }
      .about ul {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .about li {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 3px 10px 3px 6px;
        border-radius: 999px;
        background: var(--studio-accent-soft);
        font-size: 12px;
      }
      .about li ha-icon {
        width: 14px;
        height: 14px;
        --mdc-icon-size: 14px;
      }
      .about li.soon {
        background: var(--secondary-background-color, #eef1f2);
        color: var(--studio-muted);
      }
      .about li small {
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.04em;
        text-transform: uppercase;
      }
    `
		];
	}
	connectedCallback() {
		super.connectedCallback(), this.countFonts();
	}
	async countFonts() {
		if (this.hass) try {
			this.fontCount = (await ep(this.hass)).length;
		} catch {
			this.fontCount = 0;
		}
	}
	close() {
		W(this, "settings-close");
	}
	select(e) {
		this.tab = e, e === "overview" && this.countFonts();
	}
	renderTab(e) {
		return I`
      <button
        type="button"
        role="tab"
        data-tab=${e.id}
        aria-selected=${this.tab === e.id ? "true" : "false"}
        @click=${() => this.select(e.id)}
      >
        <ha-icon icon=${e.icon}></ha-icon>
        ${e.label}
      </button>
    `;
	}
	renderAbility(e) {
		return I`
      <li class=${e.soon ? "soon" : ""}>
        <ha-icon
          icon=${e.soon ? "mdi:clock-outline" : "mdi:check"}
        ></ha-icon>
        ${e.label}
        ${e.soon ? I`
                <small>${i.settings.soon}</small>
              ` : L}
      </li>
    `;
	}
	renderAbout() {
<<<<<<< HEAD
		let e = fv()[this.tab];
=======
		let e = av()[this.tab];
>>>>>>> origin/studio_v2
		return I`
      <div class="about">
        <p>${e.text}</p>
        <ul>
          ${e.abilities.map((e) => this.renderAbility(e))}
        </ul>
      </div>
    `;
	}
	renderBody() {
		return this.tab === "fonts" ? I`
        <ods-settings-fonts .hass=${this.hass}></ods-settings-fonts>
      ` : this.tab === "widgets" ? I`
        <ods-settings-widgets
          .widgets=${this.widgets}
          .errors=${this.widgetErrors}
        ></ods-settings-widgets>
      ` : I`
      <ods-settings-overview
        .dashboards=${this.dashboards}
        .widgets=${this.widgets}
        .fontCount=${this.fontCount}
      ></ods-settings-overview>
    `;
	}
	render() {
		return I`
      <main class="settings">
        <header>
          <button
            type="button"
            class="icon-button"
            title=${i.settings.back}
            aria-label=${i.settings.back}
            @click=${this.close}
          >
            <ha-icon icon="mdi:arrow-left"></ha-icon>
          </button>
          <div>
            <h1>${i.settings.title}</h1>
            <p>${i.settings.subtitle}</p>
          </div>
        </header>
        <nav role="tablist" aria-label=${i.settings.sections}>
<<<<<<< HEAD
          ${pv().map((e) => this.renderTab(e))}
=======
          ${ov().map((e) => this.renderTab(e))}
>>>>>>> origin/studio_v2
        </nav>
        <div class="body" role="tabpanel">
          ${this.renderAbout()} ${this.renderBody()}
        </div>
      </main>
    `;
	}
};
<<<<<<< HEAD
J([B({ attribute: !1 })], mv.prototype, "hass", void 0), J([B({ attribute: !1 })], mv.prototype, "dashboards", void 0), J([B({ attribute: !1 })], mv.prototype, "widgets", void 0), J([B({ attribute: !1 })], mv.prototype, "widgetErrors", void 0), J([V()], mv.prototype, "tab", void 0), J([V()], mv.prototype, "fontCount", void 0), mv = J([z("ods-settings")], mv);
//#endregion
//#region src/ods-export-button.ts
var hv = [{
=======
q([B({ attribute: !1 })], sv.prototype, "hass", void 0), q([B({ attribute: !1 })], sv.prototype, "dashboards", void 0), q([B({ attribute: !1 })], sv.prototype, "widgets", void 0), q([B({ attribute: !1 })], sv.prototype, "widgetErrors", void 0), q([V()], sv.prototype, "tab", void 0), q([V()], sv.prototype, "fontCount", void 0), sv = q([z("ods-settings")], sv);
//#endregion
//#region src/ods-export-button.ts
var cv = [{
>>>>>>> origin/studio_v2
	format: "json",
	icon: "mdi:code-json"
}, {
	format: "yaml",
	icon: "mdi:format-list-bulleted-type"
<<<<<<< HEAD
}], gv = 190, _v = class extends R {
=======
}], lv = 190, uv = class extends R {
>>>>>>> origin/studio_v2
	constructor(...e) {
		super(...e), this.closedAt = 0;
	}
	static {
		this.styles = [G, F`
      :host {
        display: inline-flex;
      }
      .format {
        width: 100%;
        min-height: 40px;
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 0 8px;
        border: 0;
        border-radius: 7px;
        background: transparent;
        color: var(--studio-text);
        font-size: 13px;
        text-align: start;
      }
      .format:hover,
      .format:focus-visible {
        background: var(--studio-accent-soft);
        outline: 0;
      }
      .format ha-icon {
        --mdc-icon-size: 18px;
        color: var(--studio-muted);
      }
    `];
	}
	async open() {
		Date.now() - this.closedAt < 250 || (this.anchor = this.getBoundingClientRect(), await this.updateComplete, this.firstFormat?.focus());
	}
	close() {
		this.closedAt = Date.now(), this.anchor = void 0;
	}
	choose(e) {
		this.anchor = void 0, W(this, "dashboard-export", { format: e });
	}
	keepKey(e) {
		e.stopPropagation();
	}
	renderFormats() {
		return this.anchor ? I`
      <ods-popover
        .heading=${i.header.exportAs}
        .anchor=${this.anchor}
<<<<<<< HEAD
        .width=${gv}
        @popover-close=${this.close}
        @keydown=${this.keepKey}
      >
        ${hv.map(({ format: e, icon: t }) => I`
=======
        .width=${lv}
        @popover-close=${this.close}
        @keydown=${this.keepKey}
      >
        ${cv.map(({ format: e, icon: t }) => I`
>>>>>>> origin/studio_v2
            <button
              type="button"
              class="format"
              @click=${() => this.choose(e)}
            >
              <ha-icon icon=${t}></ha-icon>
              ${i.header.formats[e]}
            </button>
          `)}
      </ods-popover>
    ` : L;
	}
	render() {
		return I`
      <ha-button
        appearance="plain"
        title=${i.header.exportTitle}
        aria-haspopup="dialog"
        @click=${this.open}
      >
        <ha-icon slot="start" icon="mdi:download"></ha-icon>
        ${i.header.exportDashboard}
      </ha-button>
      ${this.renderFormats()}
    `;
	}
};
<<<<<<< HEAD
J([V()], _v.prototype, "anchor", void 0), J([El(".format")], _v.prototype, "firstFormat", void 0), _v = J([z("ods-export-button")], _v);
//#endregion
//#region src/ods-header.ts
var vv = class extends R {
=======
q([V()], uv.prototype, "anchor", void 0), q([El(".format")], uv.prototype, "firstFormat", void 0), uv = q([z("ods-export-button")], uv);
//#endregion
//#region src/ods-header.ts
var dv = class extends R {
>>>>>>> origin/studio_v2
	constructor(...e) {
		super(...e), this.view = "design", this.dirty = !1, this.saving = !1, this.sending = !1;
	}
	static {
		this.styles = [
			G,
			K,
			F`
      :host {
        display: contents;
      }
      .topbar {
        flex: none;
        height: calc(
          var(--header-height, 56px) + var(--safe-area-inset-top, 0px)
        );
        min-height: 0;
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
        align-items: center;
        gap: 14px;
        padding: var(--safe-area-inset-top, 0px) 14px 0;
        border-bottom: 1px solid var(--studio-border);
        background: var(--studio-surface);
        z-index: 5;
      }
      .editor-breadcrumb {
        min-width: 0;
        display: flex;
        align-items: center;
        gap: 8px;
        overflow: hidden;
        white-space: nowrap;
      }
      .studio-name {
        flex: none;
        font-size: 14px;
        letter-spacing: -0.01em;
      }
      .breadcrumb-divider {
        flex: none;
        color: var(--studio-border);
      }
      .breadcrumb-link {
        flex: none;
        min-height: 30px;
        padding: 0 3px;
        border: 0;
        color: var(--studio-accent);
        background: transparent;
        font-size: 12px;
        font-weight: 600;
      }
      .breadcrumb-link:hover {
        text-decoration: underline;
      }
      .dashboard-name {
        min-width: 80px;
        width: min(210px, 18vw);
        height: 32px;
        border: 1px solid transparent;
        border-radius: 7px;
        padding: 0 7px;
        background: transparent;
        font-size: 12px;
        font-weight: 600;
        text-overflow: ellipsis;
      }
      .dashboard-name:hover,
      .dashboard-name:focus {
        border-color: var(--studio-border);
        background: var(--secondary-background-color, #f3f5f6);
        outline: 0;
      }
      .view-switch {
        display: inline-flex;
        align-items: center;
        padding: 3px;
        border: 1px solid var(--studio-border);
        border-radius: 9px;
        background: var(--secondary-background-color, #f3f5f6);
      }
      .view-switch button {
        min-height: 30px;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 0 12px;
        border: 0;
        border-radius: 6px;
        color: var(--studio-muted);
        background: transparent;
        font-size: 11px;
        font-weight: 700;
      }
      .view-switch button.active {
        color: var(--studio-text);
        background: var(--studio-surface);
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12);
      }
      .view-switch ha-icon {
        width: 15px;
        height: 15px;
        --mdc-icon-size: 15px;
      }
      .editor-actions {
        min-width: 0;
        display: flex;
        justify-content: flex-end;
        align-items: center;
        gap: 4px;
      }
      @media (max-width: 900px) {
        .topbar {
          height: auto;
          min-height: calc(
            var(--header-height, 56px) + var(--safe-area-inset-top, 0px)
          );
          grid-template-columns: minmax(0, 1fr) auto;
          grid-template-areas: "breadcrumb actions" "switch switch";
          gap: 5px 10px;
          padding: calc(var(--safe-area-inset-top, 0px) + 6px) 9px 6px;
        }
        .editor-breadcrumb {
          grid-area: breadcrumb;
        }
        .studio-name,
        .editor-actions .status {
          display: none;
        }
        .dashboard-name {
          width: min(180px, 36vw);
        }
        .view-switch {
          grid-area: switch;
          justify-self: center;
        }
        .editor-actions {
          grid-area: actions;
        }
      }
      @media (max-width: 600px) {
        .breadcrumb-divider:first-of-type {
          display: none;
        }
        ods-export-button {
          display: none;
        }
      }
    `
		];
	}
	onNameInput(e) {
		W(this, "dashboard-name-change", { name: Pd(e) });
	}
	get statusToggleLabel() {
		return this.dashboard.status === "ready" ? i.header.setDraft : i.header.setReady;
	}
	sendToDevice() {
		W(this, "send-to-device");
	}
	renderFileButtons() {
		return I`
      <ods-export-button></ods-export-button>
      <ha-button
        appearance="plain"
        title=${i.header.importTitle}
        @click=${() => W(this, "dashboard-import")}
      >
        <ha-icon slot="start" icon="mdi:upload"></ha-icon>
        ${i.header.importDashboard}
      </ha-button>
    `;
	}
	renderSendButton() {
		return this.dashboard.display.deviceId ? I`
      <ha-button
        appearance="plain"
        .disabled=${this.sending}
        @click=${this.sendToDevice}
      >
        <ha-icon slot="start" icon="mdi:send"></ha-icon>
        ${this.sending ? i.header.sendingToDevice : i.header.sendToDevice}
      </ha-button>
    ` : L;
	}
	render() {
		let e = this.dashboard;
		return I`
      <header class="topbar">
        <div class="editor-breadcrumb">
          <strong class="studio-name">${i.header.studio}</strong>
          <span class="breadcrumb-divider">/</span>
          <button
            class="breadcrumb-link"
            @click=${() => W(this, "show-dashboards")}
          >
            ${i.header.dashboards}
          </button>
          <span class="breadcrumb-divider">/</span>
          <input
            class="dashboard-name"
            aria-label=${i.header.name}
            .value=${e.name}
            @input=${this.onNameInput}
          />
        </div>
        <nav class="view-switch" aria-label=${i.header.view}>
          <button
            class=${this.view === "design" ? "active" : ""}
            aria-pressed=${this.view === "design"}
            @click=${() => W(this, "view-change", { view: "design" })}
          >
            <ha-icon icon="mdi:tools"></ha-icon>
            ${i.header.design}
          </button>
          <button
            class=${this.view === "code" ? "active" : ""}
            aria-pressed=${this.view === "code"}
            @click=${() => W(this, "view-change", { view: "code" })}
          >
            <ha-icon icon="mdi:code-tags"></ha-icon>
            ${i.header.code}
          </button>
        </nav>
        <div class="editor-actions">
          ${this.renderFileButtons()} ${this.renderSendButton()}
          <span class="status ${e.status}">
            ${i.dashboardStatus[e.status]}
          </span>
          <ha-button
            appearance="plain"
            @click=${() => W(this, "toggle-ready")}
          >
            ${this.statusToggleLabel}
          </ha-button>
          <button
            class="icon-button"
            title=${i.header.help}
            aria-label=${i.header.help}
            @click=${() => W(this, "help-open")}
          >
            <ha-icon icon="mdi:keyboard-outline"></ha-icon>
          </button>
          <ha-button
            appearance="filled"
            .disabled=${!this.dirty || this.saving}
            @click=${() => W(this, "dashboard-save")}
          >
            ${this.saving ? i.header.saving : i.header.save}
          </ha-button>
        </div>
      </header>
    `;
	}
};
<<<<<<< HEAD
J([B({ attribute: !1 })], vv.prototype, "dashboard", void 0), J([B()], vv.prototype, "view", void 0), J([B({ type: Boolean })], vv.prototype, "dirty", void 0), J([B({ type: Boolean })], vv.prototype, "saving", void 0), J([B({ type: Boolean })], vv.prototype, "sending", void 0), vv = J([z("ods-header")], vv);
//#endregion
//#region src/item-labels.ts
var yv = (e, t, n) => {
	if (e.kind === "widget") return t.find((t) => t.id === e.widget.type);
	if (e.kind !== "container") return n.find((t) => t.type === e.primitive.type);
}, bv = (e, t, n) => e.kind === "container" ? e.grouped ? "mdi:group" : "mdi:select-all" : yv(e, t, n)?.icon ?? "mdi:puzzle", xv = (e, t) => JSON.stringify(e ?? null) === JSON.stringify(t ?? null), Sv = (e, t, n = {}) => e.filter((e) => e.key in n || !xv(t[e.key], e.default)), Cv = (e) => Object.fromEntries(e.map((e) => [e.key, e.default ?? null])), wv = "{{  }}", Tv = class extends R {
=======
q([B({ attribute: !1 })], dv.prototype, "dashboard", void 0), q([B()], dv.prototype, "view", void 0), q([B({ type: Boolean })], dv.prototype, "dirty", void 0), q([B({ type: Boolean })], dv.prototype, "saving", void 0), q([B({ type: Boolean })], dv.prototype, "sending", void 0), dv = q([z("ods-header")], dv);
//#endregion
//#region src/item-labels.ts
var fv = (e, t, n) => {
	if (e.kind === "widget") return t.find((t) => t.id === e.widget.type);
	if (e.kind !== "container") return n.find((t) => t.type === e.primitive.type);
}, pv = (e, t, n) => e.kind === "container" ? e.grouped ? "mdi:group" : "mdi:select-all" : fv(e, t, n)?.icon ?? "mdi:puzzle", mv = (e, t) => JSON.stringify(e ?? null) === JSON.stringify(t ?? null), hv = (e, t, n = {}) => e.filter((e) => e.key in n || !mv(t[e.key], e.default)), gv = (e) => Object.fromEntries(e.map((e) => [e.key, e.default ?? null])), _v = "{{  }}", vv = class extends R {
>>>>>>> origin/studio_v2
	constructor(...e) {
		super(...e), this.label = "", this.fieldKey = "", this.disabled = !1, this.focusEditor = !1;
	}
	static {
		this.styles = [G, F`
      :host {
        display: block;
        min-width: 0;
      }
      .row {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 24px;
        gap: 4px;
        align-items: end;
      }
      .expression {
        display: grid;
        gap: 5px;
        min-width: 0;
        color: var(--studio-muted);
        font-size: 10px;
      }
      textarea {
        width: 100%;
        min-height: 28px;
        padding: 6px 8px;
        border: 1px solid var(--primary-color);
        border-radius: 7px;
        background: var(--secondary-background-color, #f3f5f6);
        color: var(--studio-text);
        font-family: var(--code-font-family, monospace);
        font-size: 12px;
        line-height: 1.4;
        resize: none;
        overflow: hidden;
      }
      textarea:disabled {
        opacity: 0.55;
      }
      .toggle {
        width: 24px;
        height: 24px;
        margin-bottom: 2px;
        padding: 0;
        border: 1px solid var(--studio-border);
        border-radius: 6px;
        background: transparent;
        color: var(--studio-muted);
        font-family: var(--code-font-family, monospace);
        font-size: 11px;
        font-weight: 700;
      }
      .toggle[aria-pressed="true"] {
        border-color: var(--primary-color);
        background: var(--primary-color);
        color: var(--text-primary-color, #fff);
      }
      .toggle:disabled {
        opacity: 0.55;
        cursor: default;
      }
    `];
	}
	updated() {
		if (this.fitEditor(), this.focusEditor && this.editor) {
			this.focusEditor = !1, this.editor.focus();
			let e = this.editor.value.length - 3;
			this.editor.setSelectionRange(e, e);
		}
	}
	fitEditor() {
		this.editor && (this.editor.style.height = "auto", this.editor.style.height = `${this.editor.scrollHeight}px`);
	}
	change(e) {
		W(this, "expression-change", {
			key: this.fieldKey,
			template: e
		});
	}
	toggle() {
		this.change(this.expression === void 0 ? void 0 : null);
	}
	onLiteralInput(e) {
		let t = e.composedPath()[0];
<<<<<<< HEAD
		t instanceof HTMLInputElement && t.type === "text" && t.value.trimStart().startsWith("{") && (this.focusEditor = !0, this.change(wv));
=======
		t instanceof HTMLInputElement && t.type === "text" && t.value.trimStart().startsWith("{") && (this.focusEditor = !0, this.change(_v));
>>>>>>> origin/studio_v2
	}
	onEditorChange(e) {
		if (!(e.target instanceof HTMLTextAreaElement)) return;
		let t = e.target.value;
		this.change(Dn(t) ? t : null);
	}
	renderEditor(e) {
		return I`
      <label class="expression">
        <span>${this.label}</span>
        <textarea
          data-expression=${this.fieldKey}
          aria-label=${this.label}
          placeholder=${i.expression.placeholder}
          rows="1"
          spellcheck="false"
          .value=${e}
          .disabled=${this.disabled}
          @input=${this.fitEditor}
          @change=${this.onEditorChange}
        ></textarea>
      </label>
    `;
	}
	render() {
		let e = this.expression !== void 0;
		return I`
      <div class="row" @input=${e ? L : this.onLiteralInput}>
        ${this.expression === void 0 ? I`
                <slot></slot>
              ` : this.renderEditor(this.expression)}
        <button
          type="button"
          class="toggle"
          data-toggle=${this.fieldKey}
          aria-pressed=${e ? "true" : "false"}
          aria-label=${i.expression.toggleLabel(this.label)}
          title=${i.expression.toggleTooltip}
          .disabled=${this.disabled}
          @click=${this.toggle}
        >
          {}
        </button>
      </div>
    `;
	}
};
<<<<<<< HEAD
J([B()], Tv.prototype, "label", void 0), J([B()], Tv.prototype, "fieldKey", void 0), J([B()], Tv.prototype, "expression", void 0), J([B({ type: Boolean })], Tv.prototype, "disabled", void 0), J([El("textarea")], Tv.prototype, "editor", void 0), Tv = J([z("ods-expression-field")], Tv);
//#endregion
//#region src/structure-model.ts
var Ev = (e, t) => `${e.name} ${g(e)}`.toLocaleLowerCase().includes(t), Dv = (e, t) => {
	let n = /* @__PURE__ */ new Set();
	for (let r of O(e)) if (Ev(r, t)) {
=======
q([B()], vv.prototype, "label", void 0), q([B()], vv.prototype, "fieldKey", void 0), q([B()], vv.prototype, "expression", void 0), q([B({ type: Boolean })], vv.prototype, "disabled", void 0), q([El("textarea")], vv.prototype, "editor", void 0), vv = q([z("ods-expression-field")], vv);
//#endregion
//#region src/structure-model.ts
var yv = (e, t) => `${e.name} ${g(e)}`.toLocaleLowerCase().includes(t), bv = (e, t) => {
	let n = /* @__PURE__ */ new Set();
	for (let r of O(e)) if (yv(r, t)) {
>>>>>>> origin/studio_v2
		n.add(r.id);
		for (let t of kt(e, r.id)) n.add(t.id);
	}
	return n;
<<<<<<< HEAD
}, Ov = (e, t, n, r) => [...e].reverse().flatMap((e) => {
=======
}, xv = (e, t, n, r) => [...e].reverse().flatMap((e) => {
>>>>>>> origin/studio_v2
	if (r && !r.has(e.id)) return [];
	let i = {
		item: e,
		depth: t
	};
<<<<<<< HEAD
	return T(e) && (r || !n.has(e.id)) ? [i, ...Ov(e.children, t + 1, n, r)] : [i];
}), kv = (e, t, n = "") => {
	let r = n.trim().toLocaleLowerCase();
	return Ov(e, 0, t, r ? Dv(e, r) : void 0);
}, Av = (e, t) => t && e >= .25 && e <= .75 ? "inside" : e < .5 ? "before" : "after", jv = (e, t, n) => {
	let r = e.findIndex((e) => e.item.id === t);
	return r < 0 ? e[0] : e[Math.min(e.length - 1, Math.max(0, r + n))];
}, Mv = 4, Nv = 16, Pv = (e) => {
=======
	return T(e) && (r || !n.has(e.id)) ? [i, ...xv(e.children, t + 1, n, r)] : [i];
}), Sv = (e, t, n = "") => {
	let r = n.trim().toLocaleLowerCase();
	return xv(e, 0, t, r ? bv(e, r) : void 0);
}, Cv = (e, t) => t && e >= .25 && e <= .75 ? "inside" : e < .5 ? "before" : "after", wv = (e, t, n) => {
	let r = e.findIndex((e) => e.item.id === t);
	return r < 0 ? e[0] : e[Math.min(e.length - 1, Math.max(0, r + n))];
}, Tv = 4, Ev = 16, Dv = (e) => {
>>>>>>> origin/studio_v2
	let t = [
		"toggle-hidden",
		"toggle-locked",
		"delete-item"
	];
	return T(e) ? [...e.grouped ? ["enter-group", "ungroup"] : ["group"], ...t] : t;
}, Q = class extends R {
	constructor(...e) {
		super(...e), this.items = [], this.widgets = [], this.primitives = [], this.selectedItemId = "", this.selectedItemIds = [], this.enteredGroupId = "", this.renameRequestId = "", this.collapsed = /* @__PURE__ */ new Set(), this.searchText = "", this.renamingId = "", this.draggingId = "", this.suppressClick = !1;
	}
	static {
		this.styles = [
			G,
			K,
			F`
      :host {
        display: contents;
      }
      .layers {
        min-height: 150px;
        flex: 0 0 clamp(176px, 38%, 420px);
        display: flex;
        flex-direction: column;
        border-bottom: 1px solid var(--studio-border);
        overflow-anchor: none;
      }
      .layers > header {
        min-height: 48px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 7px 8px 7px 11px;
      }
      .layers h2 {
        margin: 1px 0 0;
        font-size: 15px;
      }
      .layers-header-actions {
        display: flex;
        align-items: center;
        gap: 3px;
      }
      .breadcrumb {
        display: flex;
        align-items: center;
        gap: 6px;
        margin: 0 8px 4px;
        padding: 3px 4px 3px 8px;
        border: 1px solid var(--studio-accent);
        border-radius: 6px;
        background: var(--studio-accent-soft);
        color: var(--studio-accent);
        font-size: 11px;
      }
      .breadcrumb strong {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .breadcrumb button {
        border: 0;
        border-radius: 4px;
        background: transparent;
        color: inherit;
        font-size: 11px;
      }
      .tree-search {
        margin: 0 8px 6px;
      }
      .tree-search input {
        width: 100%;
        height: 28px;
        padding: 0 8px;
        border: 1px solid var(--studio-border);
        border-radius: 6px;
        background: var(--secondary-background-color, #f3f5f6);
        color: var(--studio-text);
        font-size: 11px;
      }
      .layer-list {
        min-height: 0;
        flex: 1;
        overflow: auto;
        padding: 0 6px 8px;
      }
      .empty-layers {
        margin: 10px 2px;
        color: var(--studio-muted);
        font-size: 12px;
        line-height: 1.45;
      }
      .root-row {
        position: relative;
        display: flex;
        align-items: center;
        gap: 6px;
        min-height: 28px;
        padding: 2px 6px;
        border: 1px solid transparent;
        border-radius: 5px;
        color: var(--studio-muted);
        font-size: 11px;
      }
      .root-row.active {
        color: var(--text-primary-color, #fff);
        background: var(--studio-accent);
      }
      .root-row:hover {
        background: var(--secondary-background-color, #f3f5f6);
      }
      .root-row.drop-inside,
      .layer-row.drop-inside {
        border-color: var(--studio-accent);
        background: var(--studio-accent-soft);
      }
      .layer-row {
        position: relative;
        display: grid;
        grid-template-columns: 18px 18px minmax(0, 1fr) auto;
        align-items: center;
        min-height: 34px;
        gap: 4px;
<<<<<<< HEAD
        padding: 2px 3px 2px calc(var(--depth, 0) * ${Nv}px + 3px);
=======
        padding: 2px 3px 2px calc(var(--depth, 0) * ${Ev}px + 3px);
>>>>>>> origin/studio_v2
        border: 1px solid transparent;
        border-radius: 5px;
      }
      .layer-row[data-depth]:not([data-depth="0"])::after {
        content: "";
        position: absolute;
<<<<<<< HEAD
        left: calc(var(--depth) * ${Nv}px - 5px);
=======
        left: calc(var(--depth) * ${Ev}px - 5px);
>>>>>>> origin/studio_v2
        top: 0;
        bottom: 0;
        width: 1px;
        background: var(--studio-border);
        pointer-events: none;
      }
      .layer-row:hover {
        background: var(--secondary-background-color, #f3f5f6);
      }
      .layer-row.active {
        color: var(--studio-accent);
        border-color: color-mix(
          in srgb,
          var(--studio-accent) 45%,
          var(--studio-border)
        );
        background: var(--studio-accent-soft);
      }
      .layer-row.is-hidden > span {
        opacity: 0.5;
      }
      .layer-row.dragging {
        opacity: 0.42;
      }
      .layer-row.drop-before::before,
      .layer-row.drop-after::before {
        content: "";
        position: absolute;
        left: 2px;
        right: 2px;
        z-index: 4;
        height: 2px;
        border-radius: 2px;
        background: var(--studio-accent);
        box-shadow: 0 0 0 1px
          color-mix(in srgb, var(--studio-accent) 22%, transparent);
        pointer-events: none;
      }
      .layer-row.drop-before::before {
        top: -2px;
      }
      .layer-row.drop-after::before {
        bottom: -2px;
      }
      .layer-row {
        cursor: default;
        user-select: none;
      }
      .layer-row .drag {
        width: 24px;
        height: 28px;
        color: var(--studio-muted);
        cursor: grab;
        touch-action: none;
      }
      .layer-row .drag:active {
        cursor: grabbing;
      }
      .layer-row .chevron {
        width: 16px;
        height: 24px;
      }
      .layer-row .layer-type-icon {
        width: 16px;
        height: 16px;
        color: var(--studio-accent);
        --mdc-icon-size: 16px;
      }
      .layer-row > span {
        min-width: 0;
        display: grid;
      }
      .layer-row strong {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: 11px;
        line-height: 1.2;
      }
      .layer-row small {
        display: flex;
        align-items: center;
        gap: 5px;
        color: var(--studio-muted);
        font-size: 8px;
        line-height: 1.15;
        text-transform: capitalize;
      }
      .badge {
        padding: 0 4px;
        border: 1px solid var(--studio-border);
        border-radius: 999px;
        font-size: 8px;
        text-transform: none;
      }
      .rename {
        width: 100%;
        height: 20px;
        padding: 0 4px;
        border: 1px solid var(--studio-accent);
        border-radius: 4px;
        background: var(--card-background-color, #fff);
        color: var(--studio-text);
        font-size: 11px;
      }
      .layer-actions {
        display: flex;
        align-items: center;
        gap: 1px;
        opacity: 0;
        pointer-events: none;
        transition: opacity 100ms ease;
      }
      .layer-row:hover .layer-actions,
      .layer-row:focus-within .layer-actions,
      .layer-row.active .layer-actions {
        opacity: 1;
        pointer-events: auto;
      }
      .layer-row button {
        display: grid;
        place-items: center;
        width: 27px;
        height: 27px;
        padding: 0;
        border: 0;
        border-radius: 5px;
        background: transparent;
        color: var(--studio-muted);
      }
      .layer-row button:hover {
        color: var(--studio-text);
        background: color-mix(in srgb, var(--studio-text) 8%, transparent);
      }
      .layer-row button.delete:hover {
        color: var(--error-color, #db4437);
      }
      .layer-row button ha-icon {
        width: 16px;
        height: 16px;
        --mdc-icon-size: 16px;
      }
    `
		];
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this.stopGesture?.();
	}
	willUpdate(e) {
		e.has("selectedItemId") && this.selectedItemId && this.expandAbove(this.selectedItemId);
	}
	updated(e) {
		if (e.has("renameRequestId") && this.renameRequestId) {
			let e = D(this.items, this.renameRequestId);
			e && this.startRename(e), W(this, "rename-handled");
		}
		e.has("selectedItemId") && this.selectedItemId && this.scrollToRow(this.selectedItemId);
	}
	expandAbove(e) {
		let t = kt(this.items, e).filter((e) => this.collapsed.has(e.id));
		if (t.length === 0) return;
		let n = new Set(this.collapsed);
		for (let e of t) n.delete(e.id);
		this.collapsed = n;
	}
	scrollToRow(e) {
		let t = this.layerList, n = this.shadowRoot?.querySelector(`.layer-row[data-item-id="${CSS.escape(e)}"]`);
		if (!t || !n) return;
		let r = n.offsetTop - t.offsetTop;
		r < t.scrollTop && (t.scrollTop = r);
		let i = r + n.offsetHeight - t.clientHeight;
		i > t.scrollTop && (t.scrollTop = i);
	}
	toggleCollapsed(e, t) {
		e.stopPropagation();
		let n = new Set(this.collapsed);
		n.has(t.id) ? n.delete(t.id) : n.add(t.id), this.collapsed = n;
	}
	onSearchInput(e) {
		this.searchText = Pd(e);
	}
	startRename(e) {
		this.renamingId = e.id, this.updateComplete.then(() => this.shadowRoot?.querySelector(".rename")?.select());
	}
	commitRename(e, t) {
		this.renamingId === t.id && (this.renamingId = "", W(this, "item-rename", {
			itemId: t.id,
			name: Pd(e)
		}));
	}
	onRenameKeyDown(e, t) {
		e.stopPropagation(), e.key === "Enter" && this.commitRename(e, t), e.key === "Escape" && (this.renamingId = "");
	}
	onRowPointerDown(e, t) {
		let n = e.composedPath()[0];
		e.button !== 0 || !(n instanceof HTMLElement) || n.closest("button, input") || this.startDrag(e, t.id);
	}
	startDrag(e, t) {
<<<<<<< HEAD
		this.stopGesture = rh({
			origin: e,
			threshold: Mv,
=======
		this.stopGesture = Qm({
			origin: e,
			threshold: Tv,
>>>>>>> origin/studio_v2
			onActivate: () => {
				this.draggingId = t, this.suppressClick = !0;
			},
			onMove: (e) => {
				e.preventDefault(), this.dropTarget = this.dropTargetAt(e, t);
			},
			onEnd: (e, n) => {
				let r = this.dropTarget;
				this.clearDrag(), window.setTimeout(() => {
					this.suppressClick = !1;
				}, 0), n && r && W(this, "layers-reorder", {
					itemId: t,
					targetId: r.itemId,
					edge: r.zone
				});
			},
			onCancel: () => this.clearDrag()
		});
	}
	dropTargetAt(e, t) {
		let n = this.shadowRoot?.elementFromPoint(e.clientX, e.clientY)?.closest(".layer-row, .root-row");
		if (!n) return;
		if (n.classList.contains("root-row")) return {
			itemId: "",
			zone: "inside"
		};
		let r = n.dataset.itemId, i = r ? D(this.items, r) : void 0;
		if (!i || At(this.items, i.id, t)) return;
		let a = n.getBoundingClientRect();
		return {
			itemId: i.id,
<<<<<<< HEAD
			zone: Av((e.clientY - a.top) / a.height, T(i))
=======
			zone: Cv((e.clientY - a.top) / a.height, T(i))
>>>>>>> origin/studio_v2
		};
	}
	clearDrag() {
		this.draggingId = "", this.dropTarget = void 0;
	}
	runCommand(e, t, n) {
		e.stopPropagation(), W(this, "command", {
			id: t,
			itemId: n.id
		});
	}
	collapse() {
		W(this, "inspector-collapse", { collapsed: !0 });
	}
	selectRow(e, t) {
		this.suppressClick || W(this, "item-select", {
			itemId: t.id,
			additive: zd(e)
		});
	}
	selectRoot() {
		W(this, "item-select", { itemId: "" });
	}
	exitGroup() {
		W(this, "command", { id: "exit-group" });
	}
	onRowContextMenu(e, t) {
		e.preventDefault(), e.stopPropagation(), W(this, "context-menu", {
			source: "tree",
			itemId: t.id,
			clientX: e.clientX,
			clientY: e.clientY
		});
	}
	onRootKeyDown(e) {
		(e.key === "Enter" || e.key === " ") && (e.preventDefault(), this.selectRoot());
	}
	onRowKeyDown(e, t) {
		e.target === e.currentTarget && (e.key === " " && (e.preventDefault(), W(this, "item-select", { itemId: t.id })), e.key === "F2" && (e.preventDefault(), this.startRename(t)));
	}
	onTreeKeyDown(e) {
		if (e.target instanceof HTMLInputElement) return;
<<<<<<< HEAD
		let t = kv(this.items, this.collapsed, this.searchText), n = D(this.items, this.selectedItemId);
		if (e.key === "ArrowDown" || e.key === "ArrowUp") {
			e.preventDefault();
			let n = jv(t, this.selectedItemId, e.key === "ArrowDown" ? 1 : -1);
=======
		let t = Sv(this.items, this.collapsed, this.searchText), n = D(this.items, this.selectedItemId);
		if (e.key === "ArrowDown" || e.key === "ArrowUp") {
			e.preventDefault();
			let n = wv(t, this.selectedItemId, e.key === "ArrowDown" ? 1 : -1);
>>>>>>> origin/studio_v2
			n && this.focusAndSelect(n);
		}
		e.key === "ArrowLeft" && n && (e.preventDefault(), this.foldOrGoUp(n, t)), e.key === "ArrowRight" && n && (e.preventDefault(), this.unfoldOrGoDown(n, t));
	}
	focusAndSelect(e) {
		W(this, "item-select", { itemId: e.item.id }), this.updateComplete.then(() => this.shadowRoot?.querySelector(`.layer-row[data-item-id="${CSS.escape(e.item.id)}"]`)?.focus());
	}
	foldOrGoUp(e, t) {
		if (T(e) && !this.collapsed.has(e.id)) {
			this.collapsed = /* @__PURE__ */ new Set([...this.collapsed, e.id]);
			return;
		}
		let n = kt(this.items, e.id)[0], r = n && t.find((e) => e.item.id === n.id);
		r && this.focusAndSelect(r);
	}
	unfoldOrGoDown(e, t) {
		if (!T(e)) return;
		if (this.collapsed.has(e.id)) {
			let t = new Set(this.collapsed);
			t.delete(e.id), this.collapsed = t;
			return;
		}
		let n = e.children[e.children.length - 1], r = n && t.find((e) => e.item.id === n.id);
		r && this.focusAndSelect(r);
	}
	renderCommandButton(e, t) {
		let n = gu(t), r = Nu(e);
		if (!r.isEnabled(n)) return L;
		let i = zu(r, n, Rd());
		return I`
      <button
        class=${e === "delete-item" ? "delete" : ""}
        title=${i.title}
        aria-label=${`${i.label} ${t.name}`}
        @click=${(n) => this.runCommand(n, e, t)}
      >
        <ha-icon .icon=${i.icon}></ha-icon>
      </button>
    `;
	}
	chevronLabel(e, t) {
		return t ? i.structure.collapseRow(e.name) : i.structure.expandRow(e.name);
	}
	renderChevron(e) {
		if (!T(e)) return I`
        <span></span>
      `;
		let t = !this.collapsed.has(e.id);
		return I`
      <button
        class="chevron"
        aria-label=${this.chevronLabel(e, t)}
        aria-expanded=${t}
        @click=${(t) => this.toggleCollapsed(t, e)}
      >
        <ha-icon
          icon=${t ? "mdi:chevron-down" : "mdi:chevron-right"}
        ></ha-icon>
      </button>
    `;
	}
	renderName(e) {
		return this.renamingId === e.id ? I`
      <input
        class="rename"
        aria-label=${i.structure.rename}
        .value=${e.name}
        @click=${(e) => e.stopPropagation()}
        @keydown=${(t) => this.onRenameKeyDown(t, e)}
        @blur=${(t) => this.commitRename(t, e)}
      />
    ` : I`
        <strong>${e.name}</strong>
      `;
	}
	kindLabel(e) {
		return e.kind === "widget" ? i.structure.widget : e.kind === "container" ? e.grouped ? i.structure.group : i.structure.container : e.primitive.type;
	}
	renderCaption(e) {
		return I`
      <small>
        ${this.kindLabel(e)}
        ${T(e) ? I`
                <span>(${e.children.length})</span>
              ` : L}
        ${T(e) && e.grouped ? I`
                <span class="badge">${i.structure.groupBadge}</span>
              ` : L}
      </small>
    `;
	}
	renderRow(e) {
<<<<<<< HEAD
		let { item: t, depth: n } = e, r = this.dropTarget?.itemId === t.id ? this.dropTarget.zone : void 0, i = wm({
=======
		let { item: t, depth: n } = e, r = this.dropTarget?.itemId === t.id ? this.dropTarget.zone : void 0, i = ym({
>>>>>>> origin/studio_v2
			"layer-row": !0,
			active: this.selectedItemIds.includes(t.id),
			"is-hidden": t.hidden,
			dragging: t.id === this.draggingId,
			"drop-before": r === "before",
			"drop-after": r === "after",
			"drop-inside": r === "inside"
		});
		return I`
      <div
        role="treeitem"
        tabindex="0"
        aria-label=${t.name}
        aria-level=${n + 1}
        aria-expanded=${T(t) ? !this.collapsed.has(t.id) : L}
        aria-selected=${this.selectedItemIds.includes(t.id)}
        data-item-id=${t.id}
        data-depth=${n}
        style=${H({ "--depth": String(n) })}
        class=${i}
        @pointerdown=${(e) => this.onRowPointerDown(e, t)}
        @click=${(e) => this.selectRow(e, t)}
        @contextmenu=${(e) => this.onRowContextMenu(e, t)}
        @keydown=${(e) => this.onRowKeyDown(e, t)}
      >
        ${this.renderChevron(t)}
        <ha-icon
          class="layer-type-icon"
<<<<<<< HEAD
          .icon=${bv(t, this.widgets, this.primitives)}
        ></ha-icon>
        <span>${this.renderName(t)} ${this.renderCaption(t)}</span>
        <div class="layer-actions">
          ${Pv(t).map((e) => this.renderCommandButton(e, t))}
=======
          .icon=${pv(t, this.widgets, this.primitives)}
        ></ha-icon>
        <span>${this.renderName(t)} ${this.renderCaption(t)}</span>
        <div class="layer-actions">
          ${Dv(t).map((e) => this.renderCommandButton(e, t))}
>>>>>>> origin/studio_v2
        </div>
      </div>
    `;
	}
	renderRootRow() {
		let e = this.dropTarget?.itemId === "" && this.dropTarget.zone === "inside";
		return I`
      <div
<<<<<<< HEAD
        class=${wm({
=======
        class=${ym({
>>>>>>> origin/studio_v2
			"root-row": !0,
			active: this.selectedItemIds.length === 0,
			"drop-inside": e
		})}
        role="treeitem"
        tabindex="0"
        aria-label=${i.structure.rootName}
        aria-level="0"
        aria-selected=${this.selectedItemIds.length === 0}
        @click=${this.selectRoot}
        @keydown=${this.onRootKeyDown}
      >
        <ha-icon icon="mdi:monitor-dashboard"></ha-icon>
        ${i.structure.root(this.items.length)}
      </div>
    `;
	}
	renderBreadcrumb() {
		let e = D(this.items, this.enteredGroupId);
		return e ? I`
      <nav class="breadcrumb" aria-label=${i.structure.breadcrumb}>
        <span>${i.structure.rootName}</span>
        <span>›</span>
        <strong>${e.name}</strong>
        <button @click=${this.exitGroup}>${i.structure.exit}</button>
      </nav>
    ` : L;
	}
	renderRows() {
<<<<<<< HEAD
		let e = kv(this.items, this.collapsed, this.searchText);
=======
		let e = Sv(this.items, this.collapsed, this.searchText);
>>>>>>> origin/studio_v2
		return this.items.length === 0 ? I`
        <p class="empty-layers">${i.structure.empty}</p>
      ` : I`
      ${this.renderRootRow()} ${e.map((e) => this.renderRow(e))}
    `;
	}
	render() {
		return I`
      <section class="layers">
        <header>
          <div>
            <span class="eyebrow">${i.structure.title}</span>
            <h2>${i.structure.heading}</h2>
          </div>
          <div class="layers-header-actions">
            <span class="count">${Ot(this.items)}</span>
            <button
              class="icon-button"
              title=${i.structure.collapse}
              aria-label=${i.structure.collapse}
              @click=${this.collapse}
            >
              <ha-icon icon="mdi:chevron-right"></ha-icon>
            </button>
          </div>
        </header>
        ${this.renderBreadcrumb()}
        <label class="tree-search">
          <input
            type="search"
            aria-label=${i.structure.search}
            placeholder=${i.structure.searchPlaceholder}
            .value=${this.searchText}
            @input=${this.onSearchInput}
          />
        </label>
        <div class="layer-list" role="tree" @keydown=${this.onTreeKeyDown}>
          ${this.renderRows()}
        </div>
      </section>
    `;
	}
};
J([B({ attribute: !1 })], Q.prototype, "items", void 0), J([B({ attribute: !1 })], Q.prototype, "widgets", void 0), J([B({ attribute: !1 })], Q.prototype, "primitives", void 0), J([B()], Q.prototype, "selectedItemId", void 0), J([B({ attribute: !1 })], Q.prototype, "selectedItemIds", void 0), J([B()], Q.prototype, "enteredGroupId", void 0), J([B()], Q.prototype, "renameRequestId", void 0), J([V()], Q.prototype, "collapsed", void 0), J([V()], Q.prototype, "searchText", void 0), J([V()], Q.prototype, "renamingId", void 0), J([V()], Q.prototype, "draggingId", void 0), J([V()], Q.prototype, "dropTarget", void 0), J([El(".layer-list")], Q.prototype, "layerList", void 0), Q = J([z("ods-structure")], Q);
//#endregion
//#region src/ods-inspector.ts
<<<<<<< HEAD
var Fv = 340, Iv = 560, Lv = () => ({
=======
var Ov = 340, kv = 560, Av = () => ({
>>>>>>> origin/studio_v2
	key: "background",
	label: i.fields.background,
	shape: "color",
	section: "appearance"
<<<<<<< HEAD
}), Rv = ["padding", "snapSize"], zv = (e) => Rv.some((t) => t === e), Bv = (e) => e.label, Vv = class extends R {
=======
}), jv = ["padding", "snapSize"], Mv = (e) => jv.some((t) => t === e), Nv = (e) => e.label, Q = class extends R {
>>>>>>> origin/studio_v2
	constructor(...e) {
		super(...e), this.widgets = [], this.primitives = [], this.selectedItemId = "", this.selectedItemIds = [], this.enteredGroupId = "", this.renameRequestId = "", this.collapsed = !1, this.width = 350, this.showCorners = !1;
	}
	static {
		this.styles = [
			G,
			K,
			F`
      :host {
        display: contents;
      }
      .panel {
        position: relative;
        min-width: 0;
        min-height: 0;
        background: var(--studio-surface);
      }
      .inspector {
        min-width: 0;
        border-left: 1px solid var(--studio-border);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        overflow-anchor: none;
      }
      .panel-rail {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: flex-start;
        gap: 12px;
        padding: 10px 6px;
      }
      .right-rail {
        border-left: 1px solid var(--studio-border);
      }
      .rail-label {
        writing-mode: vertical-rl;
        color: var(--studio-muted);
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.12em;
        text-transform: uppercase;
      }
      .panel-resizer {
        position: absolute;
        left: -4px;
        top: 0;
        bottom: 0;
        width: 8px;
        cursor: ew-resize;
        z-index: 6;
      }
      .panel-resizer:hover {
        background: color-mix(in srgb, var(--studio-accent) 30%, transparent);
      }
      .properties {
        min-height: 0;
        flex: 1 1 auto;
        overflow: auto;
        overflow-anchor: none;
        overscroll-behavior: contain;
      }
      .inspector-title {
        min-height: 46px;
        display: grid;
        grid-template-columns: 30px minmax(0, 1fr) auto;
        align-items: center;
        gap: 7px;
        padding: 6px 12px;
        border-bottom: 1px solid var(--studio-border);
      }
      .inspector-title > ha-icon {
        color: var(--studio-accent);
      }
      .inspector-title h2 {
        margin: 0;
        font-size: 15px;
      }
      .inspector-title p {
        margin: 3px 0 0;
        color: var(--studio-muted);
        font-size: 10px;
      }
      .inspector-section {
        border-bottom: 1px solid var(--studio-border);
      }
      .inspector-section > summary {
        display: flex;
        align-items: center;
        height: 38px;
        padding: 0 14px;
        cursor: pointer;
        gap: 7px;
        list-style: none;
        color: var(--studio-muted);
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.045em;
        text-transform: uppercase;
      }
      .inspector-section > summary::-webkit-details-marker {
        display: none;
      }
      /* The arrow that says a section opens and closes: right when closed, down when open. */
      .inspector-section > summary::before {
        content: "";
        flex: none;
        border: 4px solid transparent;
        border-left: 5px solid currentColor;
        border-right: 0;
        transition: transform 0.12s;
      }
      .inspector-section[open] > summary::before {
        transform: rotate(90deg);
      }
      .section-body {
        padding: 0 14px 12px;
      }
      .changed-dot {
        flex: none;
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: var(--studio-accent);
      }
      .reset-link {
        margin-inline-start: auto;
        padding: 2px 4px;
        border: 0;
        background: transparent;
        color: var(--studio-accent);
        font-size: 10px;
        font-weight: 500;
        letter-spacing: 0;
        text-transform: none;
        cursor: pointer;
      }
      .reset-link:hover {
        text-decoration: underline;
      }
      .field-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 6px;
      }
      .disclosure {
        margin-top: 10px;
      }
      .disclosure > summary {
        display: flex;
        align-items: center;
        gap: 7px;
        list-style: none;
        color: var(--studio-muted);
        font-size: 11px;
        cursor: pointer;
      }
      .disclosure > summary::-webkit-details-marker {
        display: none;
      }
      .disclosure > summary::before {
        content: "";
        flex: none;
        border: 4px solid transparent;
        border-left: 5px solid currentColor;
        border-right: 0;
        transition: transform 0.12s;
      }
      .disclosure[open] > summary::before {
        transform: rotate(90deg);
      }
      .disclosure > ods-anchor-picker {
        margin-top: 6px;
      }
      .value-fields {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px 8px;
        margin-top: 10px;
      }
      .value-fields:first-child {
        margin-top: 0;
      }
      .value-field {
        min-width: 0;
      }
      .value-field.wide {
        grid-column: span 2;
      }
      .stack-field {
        display: grid;
        gap: 5px;
        min-width: 0;
        color: var(--studio-muted);
        font-size: 10px;
      }
      .stack-field select {
        width: 100%;
        min-width: 0;
        height: 36px;
        padding: 0 9px;
        border: 1px solid var(--studio-border);
        border-radius: 7px;
        background: var(--secondary-background-color, #f3f5f6);
        color: var(--studio-text);
      }
      .section-body > ods-property-field,
      .section-body > ods-expression-field,
      .section-body > .text-button {
        margin-top: 10px;
      }
      .text-button {
        padding: 0;
        border: 0;
        background: none;
        color: var(--primary-color);
        font-size: 11px;
      }
      .field-grid + .field-grid,
      .field-grid + .stack-field,
      .stack-field + .field-grid {
        margin-top: 10px;
      }
      .field-help {
        color: var(--studio-muted);
        font-size: 10px;
        line-height: 1.45;
      }
      .metrics {
        display: grid;
        grid-template-columns: 1fr auto;
        gap: 5px 12px;
        font: 10px var(--code-font-family, monospace);
      }
      .metrics strong {
        text-align: right;
      }
      .locked-notice {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin: 8px 12px;
        padding: 7px 9px;
        border: 1px solid
          color-mix(
            in srgb,
            var(--warning-color, #ffa600) 45%,
            var(--studio-border)
          );
        border-radius: 7px;
        background: color-mix(
          in srgb,
          var(--warning-color, #ffa600) 10%,
          var(--studio-surface)
        );
        font-size: 11px;
      }
      .locked-notice span {
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      .locked-notice ha-icon {
        width: 15px;
        height: 15px;
        --mdc-icon-size: 15px;
      }
      .locked-notice button {
        min-height: 26px;
        padding: 0 9px;
        border: 1px solid var(--studio-border);
        border-radius: 6px;
        color: var(--primary-text-color);
        background: var(--studio-surface);
        font-size: 11px;
        font-weight: 700;
        cursor: pointer;
      }
      @media (max-width: 900px) {
        .inspector,
        .panel-rail {
          display: none;
        }
      }
    `
		];
	}
	willUpdate(e) {
		e.has("selectedItemId") && (this.showCorners = !1);
	}
	updated(e) {
		e.has("selectedItemId") && this.propertiesPanel && (this.propertiesPanel.scrollTop = 0);
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this.stopGesture?.();
	}
	startResize(e) {
		e.preventDefault();
		let t = e.clientX, n = this.width;
<<<<<<< HEAD
		this.stopGesture = rh({
			origin: e,
			onMove: (e) => {
				let r = n + t - e.clientX;
				W(this, "inspector-resize", { width: b(r, Fv, Iv) });
=======
		this.stopGesture = Qm({
			origin: e,
			onMove: (e) => {
				let r = n + t - e.clientX;
				U(this, "inspector-resize", { width: b(r, Ov, kv) });
>>>>>>> origin/studio_v2
			}
		});
	}
	expand() {
		W(this, "inspector-collapse", { collapsed: !1 });
	}
	numberFrom(e) {
		let t = Math.round(Number(e.detail.value));
		return Number.isFinite(t) ? t : void 0;
	}
	onItemFieldChange(e, t) {
		e.stopPropagation();
		let n = this.numberFrom(e);
		n !== void 0 && (t.stored && t.key.includes("_") ? W(this, "primitive-change", { value: { [t.key]: n } }) : W(this, "item-number-change", {
			key: t.key,
			value: n
		}));
	}
	onDisplayFieldChange(e) {
		e.stopPropagation();
		let { key: t } = e.detail, n = this.numberFrom(e);
<<<<<<< HEAD
		n !== void 0 && zv(t) && W(this, "display-number-change", {
=======
		n !== void 0 && Mv(t) && U(this, "display-number-change", {
>>>>>>> origin/studio_v2
			key: t,
			value: n
		});
	}
	onPicksChange(e, t, n) {
		let r = n.widget.sources[t.key] ?? [], i = e.detail.value[t.key];
		W(this, "widget-picks-change", {
			sourceKey: t.key,
			picks: oc(r, i)
		});
	}
	reloadWidgets() {
		W(this, "widgets-reload");
	}
	unlock(e) {
		W(this, "command", {
			id: "toggle-locked",
			itemId: e.id
		});
	}
	renderHeader(e, t, n) {
		return I`
      <div class="inspector-title">
        <ha-icon .icon=${n}></ha-icon>
        <div>
          <h2>${e}</h2>
          <p>${t}</p>
        </div>
      </div>
    `;
	}
	renderMetrics() {
		let e = this.preview;
		if (!e) return L;
		let { timings: t } = e, n = i.inspector.metrics, r = [
			[n.queue, t.queue],
			[n.data, t.data],
			[n.compile, t.compile],
			[n.render, t.render],
			[n.encode, t.encode],
			[n.total, t.pipeline]
		];
		return I`
      ${e.warnings.map((e) => I`
          <ha-alert class="warning" alert-type="warning">${e}</ha-alert>
        `)}
      <details class="inspector-section telemetry">
        <summary>${i.inspector.diagnostics}</summary>
        <div class="section-body metrics">
          ${r.map(([e, t]) => I`
              <span>${e}</span>
              <strong>${i.common.milliseconds(t)}</strong>
            `)}
        </div>
      </details>
    `;
	}
	renderDisplayField(e, t, n, r) {
		return I`
      <ods-property-field
        .label=${e}
        .fieldKey=${t}
        .value=${this.dashboard.display[t]}
        .min=${n}
        .max=${r}
        @field-change=${this.onDisplayFieldChange}
      ></ods-property-field>
    `;
	}
	onDashboardBackgroundChange(e) {
		e.stopPropagation();
		let t = e.detail.value;
		typeof t == "string" && W(this, "display-background-change", { color: t });
	}
	renderDashboardBackground() {
		return I`
      <ods-value-field
<<<<<<< HEAD
        .field=${Lv()}
=======
        .field=${Av()}
>>>>>>> origin/studio_v2
        .value=${this.dashboard.display.background}
        .palette=${this.dashboard.display.palette}
        .display=${this.dashboard.display}
        @primitive-field-change=${this.onDashboardBackgroundChange}
      ></ods-value-field>
    `;
	}
	renderWorkingArea() {
		return I`
      <div class="field-grid">
        ${this.renderDisplayField(i.fields.padding, "padding", 0, 1024)}
        ${this.renderDisplayField(i.fields.snapSize, "snapSize", 1, 256)}
      </div>
      <p class="field-help">${i.inspector.workingAreaHelp}</p>
    `;
	}
	renderDashboardInspector() {
		return I`
      ${this.renderHeader(i.inspector.dashboard, i.inspector.dashboardHint, "mdi:monitor")}
      <details class="inspector-section" open>
        <summary>${i.inspector.appearance}</summary>
        <div class="section-body">
          ${this.renderDashboardBackground()}
          ${this.isBasic ? L : this.renderWorkingArea()}
        </div>
      </details>
      ${this.renderMetrics()}
    `;
	}
	renderLayoutField(e, t) {
		let n = I`
      <ods-property-field
        .label=${e.label}
        .fieldKey=${e.key}
        unit="px"
        .value=${e.value}
        .min=${e.min}
        .max=${e.max}
        .disabled=${t.locked}
        @field-change=${(t) => this.onItemFieldChange(t, e)}
      ></ods-property-field>
    `;
		return e.stored ? this.renderExpressible(t, e.key, e.label, n) : n;
	}
	renderExpressible(e, t, n, r) {
		return I`
      <ods-expression-field
        .label=${n}
        .fieldKey=${t}
        .expression=${e.expressions?.[t]}
        .disabled=${e.locked}
      >
        ${r}
      </ods-expression-field>
    `;
	}
	renderVisibility(e) {
		return this.renderExpressible(e, En, i.expression.visibleLabel, I`
        <span class="field-help">${i.expression.alwaysVisible}</span>
      `);
	}
	renderCornerToggle(e) {
		return Zo(e, this.primitives) ? I`
      <button
        type="button"
        class="text-button"
        @click=${() => this.showCorners = !this.showCorners}
      >
        ${this.showCorners ? i.expression.derivedFields : i.expression.cornerFields}
      </button>
    ` : L;
	}
	renderLockedNotice(e) {
		return e.locked ? I`
      <div class="locked-notice">
        <span>
          <ha-icon icon="mdi:lock"></ha-icon>
          ${i.inspector.locked}
        </span>
        <button
          type="button"
          aria-label=${i.inspector.unlockElement}
          @click=${() => this.unlock(e)}
        >
          ${i.inspector.unlock}
        </button>
      </div>
    ` : L;
	}
	onAlignChoice(e) {
		e.stopPropagation(), W(this, "align-in-parent", { place: e.detail.anchor });
	}
	renderAlignInParent(e) {
		let t = ws(e, this.primitives), n = e.locked || t.position.length > 0;
		return I`
      <details class="disclosure">
        <summary>${i.inspector.alignInParent}</summary>
        <ods-anchor-picker
          .disabled=${n}
          @anchor-change=${this.onAlignChoice}
        ></ods-anchor-picker>
      </details>
    `;
	}
	renderLayoutSection(e) {
		let { grid: t, extra: n } = Qo(e, this.dashboard, this.primitives, this.showCorners);
		return I`
      <details class="inspector-section" open>
        <summary>${i.inspector.layout}</summary>
        <div class="section-body">
          <div class="field-grid">
            ${t.map((t) => this.renderLayoutField(t, e))}
          </div>
          ${n.map((t) => this.renderLayoutField(t, e))}
          ${e.kind === "primitive" ? this.renderValueFields(e, "layout") : L}
          ${this.renderCornerToggle(e)} ${this.renderAlignInParent(e)}
          ${this.renderVisibility(e)}
        </div>
      </details>
    `;
	}
	formSchema(e, t = !1) {
		return {
			name: e.key,
			label: e.label,
			required: t,
			selector: Ys(e.selector, this.dashboard.display.palette)
		};
	}
	renderWidgetField(e, t, n) {
		let r = $s(e);
		return r ? I`
      <div class=${r.shape === "number" ? "value-field" : "value-field wide"}>
        <ods-value-field
          .hass=${this.hass}
          .field=${r}
          .value=${t}
          .palette=${this.dashboard.display.palette}
          .display=${this.dashboard.display}
          @primitive-field-change=${(e) => this.onWidgetFieldChange(e, n)}
        ></ods-value-field>
      </div>
    ` : this.renderFormField(e, t, n);
	}
	onWidgetFieldChange(e, t) {
		e.stopPropagation(), t(e.detail.key, e.detail.value);
	}
	renderFormField(e, t, n) {
		return I`
      <div class="value-field wide">
        <ha-form
          .hass=${this.hass}
          .data=${{ [e.key]: t }}
          .schema=${[this.formSchema(e)]}
<<<<<<< HEAD
          .computeLabel=${Bv}
=======
          .computeLabel=${Nv}
>>>>>>> origin/studio_v2
          @value-changed=${(t) => n(e.key, t.detail.value[e.key])}
        ></ha-form>
      </div>
    `;
	}
	setWidgetOption(e, t) {
		W(this, "widget-options-change", { value: { [e]: t } });
	}
	setPickField(e, t, n, r, i) {
		let a = e.widget.sources[t.key] ?? [];
		W(this, "widget-picks-change", {
			sourceKey: t.key,
			picks: sc(a, n, { [r]: i }, t)
		});
	}
	renderPickFields(e, t, n) {
		let r = typeof n.label == "string" && n.label ? n.label : n.id;
		return I`
      <details class="pick-fields" data-pick=${n.id}>
        <summary>${r}</summary>
        <div class="value-fields">
          ${t.perSource.map((r) => this.renderWidgetField(r, n[r.key], (r, i) => this.setPickField(e, t, n.id, r, i)))}
        </div>
      </details>
    `;
	}
	renderSource(e, t) {
		let n = e.widget.sources[t.key] ?? [];
		return I`
      <div class="widget-source" data-source=${t.key}>
        <ha-form
          .hass=${this.hass}
          .data=${{ [t.key]: ac(t, n) }}
          .schema=${[this.formSchema(t, t.required)]}
<<<<<<< HEAD
          .computeLabel=${Bv}
=======
          .computeLabel=${Nv}
>>>>>>> origin/studio_v2
          @value-changed=${(n) => this.onPicksChange(n, t, e)}
        ></ha-form>
        ${t.perSource.length > 0 ? n.map((n) => this.renderPickFields(e, t, n)) : L}
      </div>
    `;
	}
	renderSources(e, t) {
		return t.sources.length === 0 ? L : I`
      <details class="inspector-section" open>
        <summary>${i.inspector.dataSources}</summary>
        <div class="section-body">
          ${t.sources.map((t) => this.renderSource(e, t))}
        </div>
      </details>
    `;
	}
	renderResettableSummary(e, t, n) {
		return I`
      <summary>
        ${e}
        ${t ? I`
                <span
                  class="changed-dot"
                  title=${i.inspector.changed}
                ></span>
                <button
                  type="button"
                  class="reset-link"
                  title=${i.inspector.resetTitle(e)}
                  @click=${(e) => {
			e.preventDefault(), e.stopPropagation(), n();
		}}
                >
                  ${i.inspector.reset}
                </button>
              ` : L}
      </summary>
    `;
	}
	renderOptionSection(e, t, n) {
<<<<<<< HEAD
		let r = Sv(t.fields.filter((e) => e.default !== void 0), e.widget.options);
		return I`
      <details class="inspector-section" ?open=${n}>
        ${this.renderResettableSummary(t.section, r.length > 0, () => W(this, "widget-options-change", { value: Cv(r) }))}
=======
		let r = hv(t.fields.filter((e) => e.default !== void 0), e.widget.options);
		return I`
      <details class="inspector-section" ?open=${n}>
        ${this.renderResettableSummary(t.section, r.length > 0, () => U(this, "widget-options-change", { value: gv(r) }))}
>>>>>>> origin/studio_v2
        <div class="section-body">
          <div class="value-fields">
            ${t.fields.map((t) => this.renderWidgetField(t, e.widget.options[t.key], (e, t) => this.setWidgetOption(e, t)))}
          </div>
        </div>
      </details>
    `;
	}
	renderMissingWidget(e) {
		return I`
      <details class="inspector-section" open>
        <summary>${i.inspector.widgetSettings}</summary>
        <div class="section-body">
          <ha-alert alert-type="warning">
            ${i.inspector.widgetMissing(e.widget.type)}
          </ha-alert>
          <button
            type="button"
            class="text-button"
            @click=${this.reloadWidgets}
          >
            ${i.library.reloadWidgets}
          </button>
        </div>
      </details>
    `;
	}
	renderWidgetSettings(e) {
		let t = this.widgets.find((t) => t.id === e.widget.type);
		return t ? I`
      ${this.renderSources(e, t)}
      ${t.options.map((t, n) => this.renderOptionSection(e, t, n === 0))}
    ` : this.renderMissingWidget(e);
	}
	fieldSpan(e) {
		return e.shape === "number" ? "" : "wide";
	}
	renderValueField(e, t) {
		let n = { ...e.primitive }, r = I`
      <ods-value-field
        .hass=${this.hass}
        .field=${t}
        .value=${n[t.key]}
        .palette=${this.dashboard.display.palette}
        .display=${this.dashboard.display}
        .disabled=${e.locked}
      ></ods-value-field>
    `;
		return I`
      <div class=${`value-field ${this.fieldSpan(t)}`}>
        ${this.renderExpressible(e, t.key, t.label, r)}
      </div>
    `;
	}
	renderValueFields(e, t, n = !1) {
		return I`
      <div class="value-fields">
        ${rs(e, this.primitives, t).filter((e) => !!e.advanced === n).map((t) => this.renderValueField(e, t))}
      </div>
    `;
	}
	renderAdvancedFields(e) {
		let t = rs(e, this.primitives, "appearance").filter((e) => e.advanced);
		return t.length === 0 ? L : I`
<<<<<<< HEAD
      <details class="disclosure" ?open=${Sv(t, { ...e.primitive }, e.expressions).length > 0}>
=======
      <details class="disclosure" ?open=${hv(t, { ...e.primitive }, e.expressions).length > 0}>
>>>>>>> origin/studio_v2
        <summary>${i.inspector.advanced}</summary>
        ${this.renderValueFields(e, "appearance", !0)}
      </details>
    `;
	}
	renderAppearance(e) {
<<<<<<< HEAD
		let t = Sv(rs(e, this.primitives, "appearance").filter((e) => !e.required || e.default !== void 0), { ...e.primitive }, e.expressions);
		return I`
      <details class="inspector-section" open>
        ${this.renderResettableSummary(i.inspector.appearance, t.length > 0, () => W(this, "primitive-fields-reset", { values: Cv(t) }))}
=======
		let t = hv(rs(e, this.primitives, "appearance").filter((e) => !e.required || e.default !== void 0), { ...e.primitive }, e.expressions);
		return I`
      <details class="inspector-section" open>
        ${this.renderResettableSummary(i.inspector.appearance, t.length > 0, () => U(this, "primitive-fields-reset", { values: gv(t) }))}
>>>>>>> origin/studio_v2
        <div class="section-body">
          ${this.renderValueFields(e, "appearance")}
          ${this.renderAdvancedFields(e)}
        </div>
      </details>
    `;
	}
	onBackgroundFieldChange(e, t) {
		t.stopPropagation();
		let { key: n, value: r } = t.detail;
		W(this, "container-background-change", { value: {
			...mn(e),
			[n]: r
		} });
	}
	renderBackgroundField(e, t) {
		let n = mn(e);
		return I`
      <div
        class=${t.shape === "number" ? "value-field" : "value-field wide"}
      >
        <ods-value-field
          .hass=${this.hass}
          .field=${t}
          .value=${n[t.key]}
          .palette=${this.dashboard.display.palette}
          .display=${this.dashboard.display}
          .disabled=${e.locked}
          @primitive-field-change=${(t) => this.onBackgroundFieldChange(e, t)}
        ></ods-value-field>
      </div>
    `;
	}
	renderContainerBackground(e) {
		return e.grouped ? L : I`
      <details class="inspector-section" open>
        <summary>${i.inspector.background}</summary>
        <div class="section-body">
          <div class="value-fields">
            ${pn().map((t) => this.renderBackgroundField(e, t))}
          </div>
        </div>
      </details>
    `;
	}
	renderItemSections(e) {
		return e.kind === "widget" ? I`
        ${this.isBasic ? L : this.renderLayoutSection(e)}
        ${this.renderWidgetSettings(e)}
      ` : e.kind === "container" ? I`
        ${this.renderLayoutSection(e)}
        ${this.renderContainerBackground(e)}
      ` : I`
      ${this.renderLayoutSection(e)} ${this.renderAppearance(e)}
    `;
	}
	kindOf(e) {
		return e.kind === "widget" ? i.inspector.kindWidget : e.kind === "container" ? e.grouped ? i.inspector.kindGroup : i.inspector.kindContainer : i.inspector.kindPrimitive;
	}
	renderGroupedChip(e) {
		return e.kind !== "container" || !e.grouped ? L : I`
      <div class="locked-notice grouped-chip">
        <span>
          <ha-icon icon="mdi:group"></ha-icon>
          ${i.inspector.groupedChip}
        </span>
      </div>
    `;
	}
	renderItemInspector(e) {
		return I`
<<<<<<< HEAD
      ${this.renderHeader(e.name, i.inspector.subtitle(this.kindOf(e), e.locked), bv(e, this.widgets, this.primitives))}
=======
      ${this.renderHeader(e.name, i.inspector.subtitle(this.kindOf(e), e.locked), pv(e, this.widgets, this.primitives))}
>>>>>>> origin/studio_v2
      ${this.renderGroupedChip(e)} ${this.renderLockedNotice(e)}
      ${this.renderItemSections(e)} ${this.renderMetrics()}
    `;
	}
	renderMultiInspector() {
<<<<<<< HEAD
		let e = this.selectedItemIds.length, t = eh(this.dashboard, this.selectedItemIds, (e) => this.preview?.itemBounds[e.id]);
=======
		let e = this.selectedItemIds.length, t = Ym(this.dashboard, this.selectedItemIds, (e) => this.preview?.itemBounds[e.id]);
>>>>>>> origin/studio_v2
		return I`
      ${this.renderHeader(i.inspector.selectedElements(e), i.inspector.selectionHint, "mdi:select-multiple")}
      ${t ? I`
              <details class="inspector-section" open>
                <summary>${i.inspector.boundingBox}</summary>
                <div class="section-body">
                  <div class="field-grid">
                    ${this.renderBoxValue(i.fields.x, t.x)}
                    ${this.renderBoxValue(i.fields.y, t.y)}
                    ${this.renderBoxValue(i.fields.width, t.width)}
                    ${this.renderBoxValue(i.fields.height, t.height)}
                  </div>
                </div>
              </details>
            ` : L}
    `;
	}
	renderBoxValue(e, t) {
		return I`
      <ods-property-field
        .label=${e}
        .fieldKey=${e}
        .value=${Math.round(t)}
        .disabled=${!0}
      ></ods-property-field>
    `;
	}
	renderRail() {
		return I`
      <aside class="panel panel-rail right-rail">
        <button
          class="icon-button"
          title=${i.inspector.expand}
          aria-label=${i.inspector.expand}
          @click=${this.expand}
        >
          <ha-icon icon="mdi:chevron-left"></ha-icon>
        </button>
        <span class="rail-label">${i.inspector.rail}</span>
      </aside>
    `;
	}
	renderProperties(e) {
		return this.selectedItemIds.length > 1 ? this.renderMultiInspector() : e ? this.renderItemInspector(e) : this.renderDashboardInspector();
	}
	get isBasic() {
		return this.dashboard.mode === "basic";
	}
	renderStructure() {
		return this.isBasic ? L : I`
      <ods-structure
        .items=${this.dashboard.items}
        .widgets=${this.widgets}
        .primitives=${this.primitives}
        .selectedItemId=${this.selectedItemId}
        .selectedItemIds=${this.selectedItemIds}
        .enteredGroupId=${this.enteredGroupId}
        .renameRequestId=${this.renameRequestId}
      ></ods-structure>
    `;
	}
	render() {
		if (this.collapsed) return this.renderRail();
		let e = D(this.dashboard.items, this.selectedItemId);
		return I`
      <aside class="panel inspector">
        <div
          class="panel-resizer"
          role="separator"
          aria-orientation="vertical"
          aria-label=${i.inspector.resize}
          @pointerdown=${this.startResize}
        ></div>
        ${this.renderStructure()}
        <section class="properties">${this.renderProperties(e)}</section>
      </aside>
    `;
	}
};
J([B({ attribute: !1 })], Vv.prototype, "hass", void 0), J([B({ attribute: !1 })], Vv.prototype, "dashboard", void 0), J([B({ attribute: !1 })], Vv.prototype, "widgets", void 0), J([B({ attribute: !1 })], Vv.prototype, "primitives", void 0), J([B({ attribute: !1 })], Vv.prototype, "preview", void 0), J([B()], Vv.prototype, "selectedItemId", void 0), J([B({ attribute: !1 })], Vv.prototype, "selectedItemIds", void 0), J([B()], Vv.prototype, "enteredGroupId", void 0), J([B()], Vv.prototype, "renameRequestId", void 0), J([B({ type: Boolean })], Vv.prototype, "collapsed", void 0), J([B({ type: Number })], Vv.prototype, "width", void 0), J([V()], Vv.prototype, "showCorners", void 0), J([El(".properties")], Vv.prototype, "propertiesPanel", void 0), Vv = J([z("ods-inspector")], Vv);
//#endregion
//#region src/catalog.ts
<<<<<<< HEAD
var Hv = (e, t) => {
	let n = t.trim().toLocaleLowerCase();
	return n ? e.filter((e) => `${e.name} ${e.description}`.toLocaleLowerCase().includes(n)) : e;
}, Uv = [
=======
var Pv = (e, t) => {
	let n = t.trim().toLocaleLowerCase();
	return n ? e.filter((e) => `${e.name} ${e.description}`.toLocaleLowerCase().includes(n)) : e;
}, Fv = [
>>>>>>> origin/studio_v2
	"text",
	"shapes",
	"media",
	"data",
	"debug"
<<<<<<< HEAD
], Wv = (e) => {
	let t = [...Uv], n = [...new Set(e.map((e) => e.category).filter((e) => !t.includes(e)))];
=======
], Iv = (e) => {
	let t = [...Fv], n = [...new Set(e.map((e) => e.category).filter((e) => !t.includes(e)))];
>>>>>>> origin/studio_v2
	return [...t, ...n].map((t) => ({
		id: t,
		entries: e.filter((e) => e.category === t)
	})).filter((e) => e.entries.length > 0);
<<<<<<< HEAD
}, Gv = (e) => {
	let t = /* @__PURE__ */ new Map();
	for (let n of e) t.set(n.category, [...t.get(n.category) ?? [], n]);
	return [...t.entries()];
}, Kv = 4, qv = () => ({
=======
}, Lv = (e) => {
	let t = /* @__PURE__ */ new Map();
	for (let n of e) t.set(n.category, [...t.get(n.category) ?? [], n]);
	return [...t.entries()];
}, Rv = 4, zv = () => ({
>>>>>>> origin/studio_v2
	id: "container",
	name: i.library.container,
	description: i.library.containerHint,
	icon: "mdi:select-all"
<<<<<<< HEAD
}), Jv = class extends R {
=======
}), Bv = class extends R {
>>>>>>> origin/studio_v2
	constructor(...e) {
		super(...e), this.widgets = [], this.widgetErrors = [], this.primitives = [], this.collapsed = !1, this.widgetsOnly = !1, this.searchText = "", this.foldedSections = /* @__PURE__ */ new Set(), this.suppressClick = !1;
	}
	static {
		this.styles = [
			G,
			K,
			F`
      :host {
        display: contents;
      }
      .panel {
        position: relative;
        min-width: 0;
        min-height: 0;
        background: var(--studio-surface);
      }
      .toolbox {
        border-right: 1px solid var(--studio-border);
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }
      .panel-title {
        min-height: 58px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 11px 12px;
      }
      .panel-title h2 {
        margin: 1px 0 0;
        font-size: 15px;
      }
      .search {
        margin: 0 10px 10px 9px;
        min-height: 30px;
        display: flex;
        align-items: center;
        gap: 7px;
        padding: 0 9px;
        border: 1px solid var(--studio-border);
        border-radius: 8px;
        background: var(--secondary-background-color, #f3f5f6);
      }
      .search ha-icon {
        width: 17px;
      }
      .search input {
        width: 100%;
        border: 0;
        outline: 0;
        background: transparent;
        font-size: 13px;
      }
      .catalog-scroll {
        flex: 1;
        min-height: 0;
        overflow: auto;
        padding: 0 9px 16px;
      }
      .catalog-section {
        margin-top: 8px;
      }
      .catalog-section > header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 7px 2px;
        color: var(--studio-muted);
        font: 700 10px var(--code-font-family, monospace);
        letter-spacing: 0.11em;
        text-transform: uppercase;
      }
      .section-toggle {
        display: flex;
        flex: 1;
        align-items: center;
        gap: 7px;
        padding: 0;
        border: 0;
        background: transparent;
        color: inherit;
        font: inherit;
        letter-spacing: inherit;
        text-transform: inherit;
        cursor: pointer;
      }
      /* The arrow that says a section opens and closes, as in the properties. */
      .section-toggle::before {
        content: "";
        flex: none;
        border: 4px solid transparent;
        border-left: 5px solid currentColor;
        border-right: 0;
        transition: transform 0.12s;
      }
      .section-toggle[aria-expanded="true"]::before {
        transform: rotate(90deg);
      }
      .catalog-category {
        margin: 10px 0 6px;
        color: var(--studio-muted);
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }
      .user-badge {
        justify-self: start;
        padding: 1px 6px;
        border: 1px solid var(--studio-border);
        border-radius: 999px;
        color: var(--studio-muted);
        font-size: 9px;
      }
      .widget-errors {
        margin: 6px 0;
        padding: 6px 8px;
        border: 1px solid var(--warning-color, #ffa600);
        border-radius: 7px;
        font-size: 11px;
      }
      .widget-errors summary {
        cursor: pointer;
      }
      .widget-errors ul {
        margin: 6px 0 0;
        padding-left: 16px;
      }
      .catalog-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 6px;
      }
      .catalog-item {
        min-height: 34px;
        display: grid;
        grid-template-columns: 16px minmax(0, 1fr);
        gap: 8px;
        align-items: center;
        padding: 0 10px;
        text-align: start;
        border: 1px solid var(--studio-border);
        border-radius: 8px;
        background: var(--studio-surface);
        cursor: grab;
        touch-action: none;
        user-select: none;
      }
      .catalog-item:hover {
        border-color: var(--studio-accent);
        background: var(--studio-accent-soft);
        transform: translateY(-1px);
      }
      .catalog-item:active {
        cursor: grabbing;
      }
      .catalog-item ha-icon {
        width: 16px;
        height: 16px;
        color: var(--studio-accent);
        --mdc-icon-size: 16px;
      }
      .catalog-item strong {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: 12px;
        line-height: 1.2;
      }
      .catalog-item small {
        display: none;
      }
      .empty-result {
        grid-column: 1 / -1;
        margin: 10px 2px;
        color: var(--studio-muted);
        font-size: 12px;
        line-height: 1.45;
      }
      .panel-rail {
        border-right: 1px solid var(--studio-border);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: flex-start;
        gap: 12px;
        padding: 10px 6px;
      }
      .rail-label {
        writing-mode: vertical-rl;
        color: var(--studio-muted);
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.12em;
        text-transform: uppercase;
      }
      .catalog-drag-ghost {
        position: fixed;
        z-index: 1200;
        box-sizing: border-box;
        display: grid;
        grid-template-columns: 16px minmax(0, 1fr) 14px;
        align-items: center;
        gap: 5px;
        min-height: 34px;
        padding: 0 7px;
        border: 1px solid var(--studio-accent);
        border-radius: 8px;
        color: var(--primary-text-color, #182026);
        background: var(--studio-surface);
        box-shadow: 0 7px 18px rgba(0, 0, 0, 0.22);
        font-size: 11px;
        font-weight: 700;
        pointer-events: none;
      }
      .catalog-drag-ghost ha-icon {
        width: 16px;
        height: 16px;
        --mdc-icon-size: 16px;
      }
      .catalog-drag-ghost .drag-type-icon,
      .catalog-drag-ghost .drag-add-icon {
        color: var(--studio-accent);
      }
      @media (max-width: 900px) {
        .toolbox,
        .panel-rail {
          display: none;
        }
      }
    `
		];
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this.stopGesture?.();
	}
	panelOrigin() {
		let e = this.getRootNode();
		return (e instanceof ShadowRoot ? e.host : this).getBoundingClientRect();
	}
	startDrag(e, t, n) {
		if (e.button !== 0) return;
		e.preventDefault();
		let r = e.currentTarget.getBoundingClientRect(), i = e.clientX - r.left, a = e.clientY - r.top;
<<<<<<< HEAD
		this.stopGesture = rh({
			origin: e,
			threshold: Kv,
			onActivate: () => W(this, "catalog-drag", { active: !0 }),
=======
		this.stopGesture = Qm({
			origin: e,
			threshold: Rv,
			onActivate: () => U(this, "catalog-drag", { active: !0 }),
>>>>>>> origin/studio_v2
			onMove: (e) => {
				e.preventDefault();
				let o = this.panelOrigin();
				this.ghost = {
					value: t,
					icon: n.icon,
					name: n.name,
					x: e.clientX - o.left - i,
					y: e.clientY - o.top - a,
					width: r.width,
					height: r.height
				};
			},
			onEnd: (e, n) => {
				this.ghost = void 0, n && (W(this, "catalog-drag", { active: !1 }), this.suppressClick = !0, W(this, "catalog-drop", {
					value: t,
					clientX: e.clientX,
					clientY: e.clientY
				}), window.setTimeout(() => {
					this.suppressClick = !1;
				}, 0));
			},
			onCancel: () => {
				this.ghost = void 0, W(this, "catalog-drag", { active: !1 });
			}
		});
	}
	toggleSection(e) {
		let t = new Set(this.foldedSections);
		t.has(e) ? t.delete(e) : t.add(e), this.foldedSections = t;
	}
	isOpen(e) {
		return this.searchText !== "" || !this.foldedSections.has(e);
	}
	sectionName(e) {
		return i.library.sections[e] ?? e;
	}
	renderSection(e, t, n, r, a = L) {
		let o = this.isOpen(e);
		return I`
      <section class="catalog-section" data-section=${e}>
        <header>
          <button
            type="button"
            class="section-toggle"
            aria-expanded=${o ? "true" : "false"}
            aria-label=${o ? i.library.collapseSection(t) : i.library.expandSection(t)}
            @click=${() => this.toggleSection(e)}
          >
            <span>${t}</span>
          </button>
          <span class="count">${n}</span>
          ${a}
        </header>
        ${o ? r : L}
      </section>
    `;
	}
	onSearchInput(e) {
		this.searchText = Pd(e);
	}
	addFromClick(e) {
		this.suppressClick || W(this, "catalog-add", { value: e });
	}
	renderEntry(e, t) {
		let n = `${t}:${e.id}`;
		return I`
      <button
        class="catalog-item"
        title=${i.library.entryHint(e.description)}
        @click=${() => this.addFromClick(n)}
        @pointerdown=${(t) => this.startDrag(t, n, e)}
      >
        <ha-icon .icon=${e.icon}></ha-icon>
        <strong>${e.name}</strong>
        ${e.user ? I`
                <span class="user-badge">${i.library.userWidget}</span>
              ` : L}
        <small>${e.description}</small>
      </button>
    `;
	}
	renderEntries(e, t) {
		return I`
      ${e.map((e) => this.renderEntry(e, t))}
    `;
	}
	reloadWidgets() {
		W(this, "widgets-reload");
	}
	renderWidgetErrors() {
		return this.widgetErrors.length === 0 ? L : I`
      <details class="widget-errors">
        <summary>
          <ha-icon icon="mdi:alert-outline"></ha-icon>
          ${i.library.widgetErrors(this.widgetErrors.length)}
        </summary>
        <ul>
          ${this.widgetErrors.map((e) => I`
              <li>
                <strong>${e.folder}</strong>
                ${e.message}
              </li>
            `)}
        </ul>
      </details>
    `;
	}
	renderWidgetEntries(e) {
		return e.length === 0 ? I`
        <p class="empty-result">${i.library.noWidgets}</p>
      ` : I`
<<<<<<< HEAD
      ${Gv(e).map(([e, t]) => I`
=======
      ${Lv(e).map(([e, t]) => I`
>>>>>>> origin/studio_v2
          <h4 class="catalog-category">${e}</h4>
          <div class="catalog-grid">
            ${t.map((e) => this.renderEntry({
			...e,
			user: !e.builtin
		}, "widget"))}
          </div>
        `)}
    `;
	}
	renderGhost() {
		let e = this.ghost;
		if (!e) return L;
		let t = H({
			left: `${e.x}px`,
			top: `${e.y}px`,
			width: `${e.width}px`,
			height: `${e.height}px`
		});
		return I`
      <div
        class="catalog-drag-ghost"
        data-catalog-value=${e.value}
        style=${t}
      >
        <ha-icon class="drag-type-icon" .icon=${e.icon}></ha-icon>
        <span>${e.name}</span>
        <ha-icon class="drag-add-icon" icon="mdi:plus"></ha-icon>
      </div>
    `;
	}
	renderContainerSection(e) {
		return this.renderSection("containers", i.library.containers, e.length, I`
        <div class="catalog-grid">
          ${this.renderEntries(e, "container")}
        </div>
      `);
	}
	renderPrimitiveSection(e, t) {
		return this.renderSection(e, this.sectionName(e), t.length, I`
        <div class="catalog-grid">
          ${this.renderEntries(t, "primitive")}
        </div>
      `);
	}
	renderWidgetSection(e) {
		let t = I`
      <button
        class="icon-button"
        title=${i.library.reloadWidgets}
        aria-label=${i.library.reloadWidgets}
        @click=${this.reloadWidgets}
      >
        <ha-icon icon="mdi:refresh"></ha-icon>
      </button>
    `;
		return this.renderSection("widgets", i.library.widgets, e.length, I`
        ${this.renderWidgetErrors()} ${this.renderWidgetEntries(e)}
      `, t);
	}
	renderSections(e, t, n) {
		if (this.widgetsOnly) return this.renderWidgetSection(n);
		let r = this.searchText !== "";
		return r && !e.length && !t.length && !n.length ? I`
        <p class="empty-result">${i.library.noMatches}</p>
      ` : I`
      ${r && e.length === 0 ? L : this.renderContainerSection(e)}
<<<<<<< HEAD
      ${Wv(t).map((e) => this.renderPrimitiveSection(e.id, e.entries))}
=======
      ${Iv(t).map((e) => this.renderPrimitiveSection(e.id, e.entries))}
>>>>>>> origin/studio_v2
      ${r && n.length === 0 ? L : this.renderWidgetSection(n)}
    `;
	}
	get heading() {
		return this.widgetsOnly ? i.basic.widgetsHeading : i.library.heading;
	}
	render() {
		if (this.collapsed) return I`
        <aside class="panel panel-rail">
          <button
            class="icon-button"
            title=${i.library.expand}
            aria-label=${i.library.expand}
            @click=${() => W(this, "library-collapse", { collapsed: !1 })}
          >
            <ha-icon icon="mdi:chevron-right"></ha-icon>
          </button>
          <span class="rail-label">${i.library.title}</span>
        </aside>
      `;
<<<<<<< HEAD
		let e = Hv(this.widgets, this.searchText), t = Hv([qv()], this.searchText), n = Hv(this.primitives, this.searchText).map((e) => ({
=======
		let e = Pv(this.widgets, this.searchText), t = Pv([zv()], this.searchText), n = Pv(this.primitives, this.searchText).map((e) => ({
>>>>>>> origin/studio_v2
			...e,
			id: e.type
		}));
		return I`
      ${this.renderGhost()}
      <aside class="panel toolbox">
        <div class="panel-title">
          <div>
            <span class="eyebrow">${i.library.title}</span>
            <h2>${this.heading}</h2>
          </div>
          <button
            class="icon-button"
            title=${i.library.collapse}
            aria-label=${i.library.collapse}
            @click=${() => W(this, "library-collapse", { collapsed: !0 })}
          >
            <ha-icon icon="mdi:chevron-left"></ha-icon>
          </button>
        </div>
        <label class="search">
          <ha-icon icon="mdi:magnify"></ha-icon>
          <input
            type="search"
            aria-label=${i.library.search}
            placeholder=${i.library.searchPlaceholder}
            .value=${this.searchText}
            @input=${this.onSearchInput}
          />
        </label>
        <div class="catalog-scroll">
          ${this.renderSections(t, n, e)}
        </div>
      </aside>
    `;
	}
};
<<<<<<< HEAD
J([B({ attribute: !1 })], Jv.prototype, "widgets", void 0), J([B({ attribute: !1 })], Jv.prototype, "widgetErrors", void 0), J([B({ attribute: !1 })], Jv.prototype, "primitives", void 0), J([B({ type: Boolean })], Jv.prototype, "collapsed", void 0), J([B({ type: Boolean })], Jv.prototype, "widgetsOnly", void 0), J([V()], Jv.prototype, "searchText", void 0), J([V()], Jv.prototype, "foldedSections", void 0), J([V()], Jv.prototype, "ghost", void 0), Jv = J([z("ods-library")], Jv);
//#endregion
//#region src/ods-new-dashboard-dialog.ts
var Yv = {
	width: 420,
	height: 150
}, Xv = class extends R {
=======
q([B({ attribute: !1 })], Bv.prototype, "widgets", void 0), q([B({ attribute: !1 })], Bv.prototype, "widgetErrors", void 0), q([B({ attribute: !1 })], Bv.prototype, "primitives", void 0), q([B({ type: Boolean })], Bv.prototype, "collapsed", void 0), q([B({ type: Boolean })], Bv.prototype, "widgetsOnly", void 0), q([V()], Bv.prototype, "searchText", void 0), q([V()], Bv.prototype, "foldedSections", void 0), q([V()], Bv.prototype, "ghost", void 0), Bv = q([z("ods-library")], Bv);
//#endregion
//#region src/ods-new-dashboard-dialog.ts
var Vv = {
	width: 420,
	height: 150
}, Hv = class extends R {
>>>>>>> origin/studio_v2
	constructor(...e) {
		super(...e), this.devices = [], this.source = "custom", this.deviceId = "", this.saving = !1;
	}
	static {
		this.styles = [
			G,
			K,
			F`
      :host {
        display: contents;
      }
      .new-dashboard-content {
        display: grid;
        gap: 16px;
        padding: 18px 22px 22px;
      }
      .form-label {
        color: var(--studio-muted);
        font-size: 11px;
        font-weight: 700;
      }
      .dashboard-source-options {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 9px;
      }
      .dashboard-source {
        min-width: 0;
        min-height: 52px;
        display: grid;
        grid-template-columns: 24px minmax(0, 1fr);
        align-items: center;
        gap: 9px;
        padding: 8px 10px;
        border: 1px solid var(--studio-border);
        border-radius: 9px;
        text-align: start;
        background: var(--studio-surface);
      }
      .dashboard-source.selected {
        border-color: var(--studio-accent);
        box-shadow: inset 0 0 0 1px var(--studio-accent);
        background: var(--studio-accent-soft);
      }
      .dashboard-source:disabled {
        cursor: not-allowed;
        opacity: 0.52;
      }
      .dashboard-source ha-icon {
        color: var(--studio-accent);
      }
      .dashboard-source span {
        min-width: 0;
        display: grid;
        gap: 3px;
      }
      .dashboard-source strong {
        font-size: 12px;
      }
      .dashboard-source small {
        overflow: hidden;
        color: var(--studio-muted);
        font-size: 10px;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .swatch {
        width: 9px;
        height: 9px;
        border: 1px solid
          color-mix(in srgb, var(--studio-text) 25%, transparent);
        border-radius: 50%;
      }
      .fields {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: var(--ha-space-3, 12px);
        align-items: start;
      }
      .fields > * {
        min-width: 0;
      }
      .preview {
        overflow: hidden;
        border: 1px solid var(--studio-border);
        border-radius: 11px;
        background: var(--studio-surface);
      }
      .preview-stage {
        position: relative;
        height: 190px;
        background: var(--secondary-background-color, #f3f5f6);
      }
      .preview-stage ods-display-preview {
        width: 100%;
        height: 100%;
      }
      .turn {
        position: absolute;
        top: 10px;
        width: 44px;
        height: 44px;
        display: grid;
        place-items: center;
        padding: 0;
        border: 1px solid var(--studio-border);
        border-radius: 10px;
        background: var(--studio-surface);
        color: var(--studio-text);
      }
      .turn:hover,
      .turn:focus-visible {
        border-color: var(--studio-accent);
        background: var(--studio-accent-soft);
        outline: 0;
      }
      /* The arrows say which way the display turns, so they keep their sides in RTL. */
      .turn.left {
        left: 11px;
      }
      .turn.right {
        right: 11px;
      }
      .preview-meta {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        height: 36px;
        padding: 0 12px;
        border-top: 1px solid var(--studio-border);
        color: var(--studio-muted);
        font-size: 11px;
      }
      .preview-meta .resolution {
        color: var(--studio-text);
        font-variant-numeric: tabular-nums;
      }
      .preview-meta .colors {
        display: inline-flex;
        align-items: center;
        gap: 7px;
      }
      .preview-meta .swatches {
        display: inline-flex;
        gap: 3px;
      }
      .new-dashboard-content ha-form {
        display: block;
      }
      .dashboard-source-options.modes {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      @media (max-width: 600px) {
        .fields {
          grid-template-columns: 1fr;
        }
        .dashboard-source-options,
        .dashboard-source-options.modes {
          grid-template-columns: 1fr;
        }
      }
    `
		];
	}
	formChanged(e) {
		W(this, "new-dashboard-change", { value: e.detail.value });
	}
	deviceChanged(e) {
		W(this, "new-dashboard-device", { deviceId: e.detail.value.deviceId ?? "" });
	}
	profileChanged(e) {
		W(this, "new-dashboard-profile", { profileId: e.detail.value.profileId ?? "" });
	}
	close() {
		W(this, "new-dashboard-close");
	}
	create() {
		W(this, "dashboard-create");
	}
	renderChoice(e, t, n, r, i) {
		return I`
      <button
        class=${e ? "dashboard-source selected" : "dashboard-source"}
        type="button"
        role="radio"
        aria-checked=${e ? "true" : "false"}
        @click=${i}
      >
        <ha-icon icon=${t}></ha-icon>
        <span>
          <strong>${n}</strong>
          <small>${r}</small>
        </span>
      </button>
    `;
	}
	renderSource(e, t, n, r) {
		return this.renderChoice(this.source === e, t, n, r, () => W(this, "new-dashboard-source", { source: e }));
	}
	renderMode(e, t, n, r) {
		return this.renderChoice(this.dashboard.mode === e, t, n, r, () => W(this, "new-dashboard-mode", { mode: e }));
	}
	renderModes() {
		let e = i.basic;
		return I`
      <span class="form-label">${e.modeTitle}</span>
      <div
        class="dashboard-source-options modes"
        role="radiogroup"
        aria-label=${e.modeTitle}
      >
        ${this.renderMode("basic", "mdi:view-grid-plus", e.basic, e.basicHint)}
        ${this.renderMode("advanced", "mdi:vector-arrange-below", e.advanced, e.advancedHint)}
      </div>
    `;
	}
	renderSources() {
		let e = i.newDashboard;
		return I`
      <div
        class="dashboard-source-options"
        role="radiogroup"
        aria-label=${e.sources}
      >
        ${this.renderSource("device", "mdi:devices", e.fromDevice, e.fromDeviceHint)}
        ${this.renderSource("preset", "mdi:format-list-bulleted", e.preset, e.presetHint)}
        ${this.renderSource("custom", "mdi:monitor", e.customSize, e.customSizeHint)}
      </div>
    `;
	}
	renderForm(e, t = !1) {
		return I`
      <ha-form
        ?autofocus=${t}
        .hass=${this.hass}
        .data=${Qu(this.dashboard)}
        .schema=${e}
        .computeLabel=${Dd}
        @value-changed=${this.formChanged}
      ></ha-form>
    `;
	}
	renderPicker(e, t, n, r, i) {
		return I`
      <ha-form
        .hass=${this.hass}
        .data=${{ [e]: r }}
        .schema=${[{
			name: e,
			label: t,
			selector: { select: {
				mode: "dropdown",
				options: n
			} }
		}]}
        .computeLabel=${Dd}
        @value-changed=${i}
      ></ha-form>
    `;
	}
	renderDevicePicker() {
		let e = this.devices.map((e) => ({
			value: e.id,
			label: `${e.name} · ${i.common.size(e.width, e.height)}`
		}));
		return this.renderPicker("deviceId", i.newDashboard.device, e, this.deviceId, this.deviceChanged);
	}
	renderProfilePicker() {
		let e = pd.map((e) => ({
			value: e.id,
			label: `${e.manufacturer} · ${e.name}`
		}));
		return this.renderPicker("profileId", i.newDashboard.display, e, this.dashboard.display.profileId ?? "", this.profileChanged);
	}
	get palettes() {
		return this.source === "custom" ? fd : this.source === "preset" ? ko(this.dashboard.display.profileId).palettes : [];
	}
	renderPickerAndName() {
		if (this.source === "device" && this.devices.length === 0) return I`
        <ha-alert alert-type="info">${i.newDashboard.noDevices}</ha-alert>
        ${this.renderForm(Td(), !0)}
      `;
		if (this.source === "custom") {
			let e = this.palettes;
			return I`
        <div class="fields">
          ${this.renderForm(Td(), !0)}
          ${this.renderForm(vd(e))}
        </div>
        ${this.renderForm(_d())}
      `;
		}
		return I`
      <div class="fields">${this.source === "device" ? this.renderDevicePicker() : this.renderProfilePicker()} ${this.renderForm(Td(), !0)}</div>
      ${this.palettes.length > 1 ? this.renderForm(vd(this.palettes)) : L}
    `;
	}
	turn(e) {
		let t = Gu(this.dashboard.display.rotation, e);
		W(this, "new-dashboard-change", { value: { rotation: String(t) } });
	}
	renderTurnButton(e, t, n) {
		return I`
      <button
        type="button"
        class="turn ${e === 1 ? "right" : "left"}"
        aria-label=${t}
        title=${t}
        @click=${() => this.turn(e)}
      >
        <ha-icon icon=${n}></ha-icon>
      </button>
    `;
	}
	renderPaletteSummary() {
		let { palette: e } = this.dashboard.display;
		return I`
      <span class="colors" title=${xo[e]}>
        <span class="swatches">
          ${So[e].map((e) => I`
              <i class="swatch" style=${`background:${e}`}></i>
            `)}
        </span>
        ${xo[e]}
      </span>
    `;
	}
	renderPreview() {
		let { display: e } = this.dashboard, t = i.newDashboard;
		return I`
      <section class="preview" aria-label=${t.previewLabel}>
        <div class="preview-stage">
          ${this.renderTurnButton(-1, t.turnLeft, "mdi:rotate-left")}
          ${this.renderTurnButton(1, t.turnRight, "mdi:rotate-right")}
          <ods-display-preview
            turns
            .width=${e.width}
            .height=${e.height}
            .rotation=${e.rotation}
            .background=${e.background}
            .accent=${kd(e.palette)}
<<<<<<< HEAD
            .box=${Yv}
=======
            .box=${Vv}
>>>>>>> origin/studio_v2
          ></ods-display-preview>
        </div>
        <div class="preview-meta">
          <span class="resolution" aria-live="polite">
            ${i.common.sizeInPixels(e.width, e.height)} ·
            ${e.rotation}°
          </span>
          ${this.renderPaletteSummary()}
        </div>
      </section>
    `;
	}
	renderLayouts() {
		let { layout: e, display: t } = this.dashboard;
		return e ? I`
      <span class="form-label">${i.basic.stepLayout}</span>
      <ods-layout-picker
        .space=${t}
        .layout=${e}
      ></ods-layout-picker>
    ` : L;
	}
	renderAdvanced() {
		return this.dashboard.mode === "basic" ? L : this.renderForm(wd());
	}
	render() {
		return I`
      <ha-dialog
        .open=${!0}
        width="medium"
        style="--ha-dialog-width-md: 720px"
        header-title=${i.newDashboard.title}
        header-subtitle=${i.newDashboard.subtitle}
        @closed=${this.close}
      >
        <div class="new-dashboard-content">
          ${this.renderModes()}
          <span class="form-label">${i.newDashboard.startFrom}</span>
          ${this.renderSources()} ${this.renderPickerAndName()}
          ${this.renderPreview()} ${this.renderLayouts()}
          ${this.renderAdvanced()}
        </div>
        <ha-dialog-footer slot="footer">
          <ha-button
            slot="secondaryAction"
            appearance="plain"
            @click=${this.close}
          >
            ${i.common.cancel}
          </ha-button>
          <ha-button
            slot="primaryAction"
            appearance="filled"
            .disabled=${this.saving || !rd(this.dashboard)}
            @click=${this.create}
          >
            ${this.saving ? i.newDashboard.creating : i.newDashboard.create}
          </ha-button>
        </ha-dialog-footer>
      </ha-dialog>
    `;
	}
};
<<<<<<< HEAD
J([B({ attribute: !1 })], Xv.prototype, "hass", void 0), J([B({ attribute: !1 })], Xv.prototype, "dashboard", void 0), J([B({ attribute: !1 })], Xv.prototype, "devices", void 0), J([B()], Xv.prototype, "source", void 0), J([B()], Xv.prototype, "deviceId", void 0), J([B({ type: Boolean })], Xv.prototype, "saving", void 0), Xv = J([z("ods-new-dashboard-dialog")], Xv);
//#endregion
//#region src/ods-app.ts
var Zv = (e, t) => kt(e.items, t).map((e) => e.id), Qv = "opendisplay_studio.clipboard", $v = 228, ey = 36, ty = 9, ny = 8, ry = () => {
	try {
		let e = window.localStorage.getItem(Qv), t = e ? JSON.parse(e) : void 0;
		return iy(t) ? t : void 0;
	} catch {
		return;
	}
}, iy = (e) => typeof e == "object" && !!e && "items" in e && Array.isArray(e.items), ay = (e) => {
	try {
		window.localStorage.setItem(Qv, JSON.stringify(e));
	} catch {}
}, oy = 300, sy = "debug_grid", cy = (e, t) => e === "left" ? {
=======
q([B({ attribute: !1 })], Hv.prototype, "hass", void 0), q([B({ attribute: !1 })], Hv.prototype, "dashboard", void 0), q([B({ attribute: !1 })], Hv.prototype, "devices", void 0), q([B()], Hv.prototype, "source", void 0), q([B()], Hv.prototype, "deviceId", void 0), q([B({ type: Boolean })], Hv.prototype, "saving", void 0), Hv = q([z("ods-new-dashboard-dialog")], Hv);
//#endregion
//#region src/ods-app.ts
var Uv = (e, t) => kt(e.items, t).map((e) => e.id), Wv = "opendisplay_studio.clipboard", Gv = 228, Kv = 36, qv = 9, Jv = 8, Yv = () => {
	try {
		let e = window.localStorage.getItem(Wv), t = e ? JSON.parse(e) : void 0;
		return Xv(t) ? t : void 0;
	} catch {
		return;
	}
}, Xv = (e) => typeof e == "object" && !!e && "items" in e && Array.isArray(e.items), Zv = (e) => {
	try {
		window.localStorage.setItem(Wv, JSON.stringify(e));
	} catch {}
}, Qv = 300, $v = "debug_grid", ey = (e, t) => e === "left" ? {
>>>>>>> origin/studio_v2
	dx: -t,
	dy: 0
} : e === "right" ? {
	dx: t,
	dy: 0
} : e === "up" ? {
	dx: 0,
	dy: -t
} : {
	dx: 0,
	dy: t
<<<<<<< HEAD
}, ly = 220, uy = 5e3, $ = class extends R {
	constructor(...e) {
		super(...e), this.dashboards = [], this.brokenDashboards = [], this.view = "dashboards", this.widgets = [], this.widgetErrors = [], this.notice = "", this.sending = !1, this.importRound = 0, this.primitives = [], this.selection = [], this.enteredGroupId = "", this.shortcutsOpen = !1, this.renameRequestId = "", this.clipboard = ry(), this.loading = !0, this.saving = !1, this.saveAgain = !1, this.dirty = !1, this.conflictError = "", this.error = "", this.draggingCatalog = !1, this.undoCount = 0, this.redoCount = 0, this.pendingDeleteIds = [], this.leftCollapsed = !1, this.rightCollapsed = !1, this.inspectorWidth = 350, this.snapEnabled = !0, this.alignTo = "selection", this.viewport = ks, this.focusSource = new em(this), this.newDashboardOpen = !1, this.newDashboard = Zu("en"), this.newDashboardSource = "custom", this.newDashboardDeviceId = "", this.displayDevices = [], this.versionsOf = "", this.versionsNotice = "", this.versionsError = "", this.basicStep = "layout", this.selectedRegionId = "", this.previewRequest = 0, this.layoutRequest = 0, this.layoutKey = "", this.bootstrapStarted = !1, this.history = new nm(), this.undo = () => {
=======
}, ty = 220, ny = 5e3, $ = class extends R {
	constructor(...e) {
		super(...e), this.dashboards = [], this.brokenDashboards = [], this.view = "dashboards", this.widgets = [], this.widgetErrors = [], this.notice = "", this.sending = !1, this.importRound = 0, this.primitives = [], this.selection = [], this.enteredGroupId = "", this.shortcutsOpen = !1, this.renameRequestId = "", this.clipboard = Yv(), this.loading = !0, this.saving = !1, this.saveAgain = !1, this.dirty = !1, this.conflictError = "", this.error = "", this.draggingCatalog = !1, this.undoCount = 0, this.redoCount = 0, this.pendingDeleteIds = [], this.leftCollapsed = !1, this.rightCollapsed = !1, this.inspectorWidth = 350, this.snapEnabled = !0, this.alignTo = "selection", this.viewport = ks, this.focusSource = new Yp(this), this.newDashboardOpen = !1, this.newDashboard = Zu("en"), this.newDashboardSource = "custom", this.newDashboardDeviceId = "", this.displayDevices = [], this.basicStep = "layout", this.selectedRegionId = "", this.previewRequest = 0, this.layoutRequest = 0, this.layoutKey = "", this.bootstrapStarted = !1, this.history = new Zp(), this.undo = () => {
>>>>>>> origin/studio_v2
			this.current && this.restore(this.history.undo(this.current));
		}, this.redo = () => {
			this.current && this.restore(this.history.redo(this.current));
		}, this.commandActions = {
			undo: () => this.undo(),
			redo: () => this.redo(),
			requestDelete: (e) => {
				this.pendingDeleteIds = e;
			},
			toggleFlag: (e, t) => this.mutate((n) => {
				for (let r of e) Vl(n, r, t);
			}),
			group: (e) => this.groupSelection(e),
			ungroup: (e) => this.ungroup(e),
			enterGroup: (e) => this.enterGroup(e),
			exitGroup: () => this.exitGroup(),
			deselect: () => this.clearSelection(),
			copy: (e) => this.copy(e),
			cut: (e) => this.cut(e),
			paste: () => this.paste(),
			pasteHere: () => this.pasteHere(),
			duplicate: (e) => this.duplicate(e),
			arrange: (e, t) => this.arrange(e, t),
			align: (e, t) => this.align(e, t),
			distribute: (e, t) => this.distribute(e, t),
			rename: (e) => {
				this.renameRequestId = e;
			},
			save: () => void this.saveDashboard(),
			toggleCode: () => this.setEditorView(this.view === "code" ? "design" : "code"),
			zoom: (e) => this.zoom(e),
			nudge: (e, t, n) => this.nudge(e, t, n),
			showShortcuts: () => {
				this.shortcutsOpen = !0;
			}
		}, this.onKeyDown = (e) => {
			if (e.defaultPrevented) return;
			if (this.menu && e.key === "Escape") {
				e.preventDefault(), this.closeMenu();
				return;
			}
			if (Fd(e) || this.view === "dashboards" || this.view === "settings") return;
			let t = Iu(e, this.commandContext());
			!t || this.view === "code" && !t.anywhere || (e.preventDefault(), this.runCommand(t.id));
		}, this.lastNudgeAt = 0;
	}
	static {
		this.styles = [
			G,
			K,
			F`
      :host {
        --studio-accent: var(--primary-color, #03a9f4);
        --studio-accent-soft: color-mix(
          in srgb,
          var(--studio-accent) 14%,
          transparent
        );
        --studio-border: var(--divider-color, #d5dadd);
        --studio-surface: var(--card-background-color, #fff);
        --studio-text: var(--primary-text-color, #202124);
        --studio-muted: var(--secondary-text-color, #68727a);
        display: block;
        width: 100%;
        height: 100vh;
        height: 100dvh;
        max-height: 100vh;
        max-height: 100dvh;
        min-height: 0;
        color: var(--studio-text);
        background: var(--primary-background-color, #f5f7f8);
        font-family: var(--paper-font-body1_-_font-family, Roboto, sans-serif);
        overflow: hidden;
        overflow-anchor: none;
        contain: size layout paint;
      }
      .menu-scrim {
        position: absolute;
        inset: 0;
        z-index: 40;
      }
      .menu-layer {
        position: absolute;
        z-index: 41;
      }
      .shell {
        height: 100%;
        max-height: 100%;
        min-height: 0;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        overflow-anchor: none;
      }
      .layout {
        flex: 1;
        min-height: 0;
        display: grid;
        grid-template-columns: var(--toolbox-width) minmax(0, 1fr) var(
            --inspector-width
          );
        overflow: hidden;
      }
      .basic-left {
        min-width: 0;
        min-height: 0;
        display: grid;
        grid-template-rows: auto minmax(0, 1fr);
      }
      .dashboard-empty {
        position: relative;
        height: 100%;
        display: grid;
        place-items: center;
        padding: 24px;
        background:
          radial-gradient(
            circle at 50% 30%,
            color-mix(in srgb, var(--studio-accent) 12%, transparent),
            transparent 42%
          ),
          var(--primary-background-color, #f5f7f8);
      }
      @media (max-width: 900px) {
        .layout {
          grid-template-columns: minmax(0, 1fr) !important;
        }
        /* The tools scroll by themselves and leave room for the canvas below them. */
        .layout.basic {
          grid-template-rows: auto minmax(0, 1fr);
        }
        .basic-left {
          max-height: 50vh;
        }
      }
    `
		];
	}
	get selectedItemId() {
		return this.selection.at(-1) ?? "";
	}
	get language() {
		return this.hass?.language || "en";
	}
	connectedCallback() {
		super.connectedCallback(), window.addEventListener("keydown", this.onKeyDown);
	}
	firstUpdated() {
		this.ensureBootstrap(), n(customElements, (e) => document.createElement(e));
	}
	willUpdate(e) {
		e.has("hass") && this.hass && h(this.hass.language);
	}
	updated(e) {
		e.has("hass") && (this.ensureBootstrap(), this.refreshOnStateChange(e.get("hass"))), this.refreshLayoutFrames();
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this.previewTimer && window.clearTimeout(this.previewTimer), this.stateTimer && window.clearTimeout(this.stateTimer), this.clockTimer && window.clearTimeout(this.clockTimer), this.noticeTimer && window.clearTimeout(this.noticeTimer), window.removeEventListener("keydown", this.onKeyDown);
	}
	ensureBootstrap() {
		!this.hass || this.bootstrapStarted || (this.bootstrapStarted = !0, this.bootstrap());
	}
	async bootstrap() {
		let e = this.hass;
		if (e) {
			this.loading = !0, this.error = "";
			try {
				let t = await jf(e);
				this.dashboards = t.dashboards, this.brokenDashboards = t.brokenDashboards, this.widgets = t.widgets, this.widgetErrors = t.widgetErrors, this.primitives = t.primitives, tp(t.fonts), this.layoutLimits = t.layoutLimits, this.current = void 0, this.preview = void 0, this.show("dashboards"), this.clearHistory(), this.newDashboard = Zu(e.language);
			} catch (e) {
				this.error = U(e, i.app.loadFailed);
			} finally {
				this.loading = !1;
			}
		}
	}
	async openNewDashboard() {
		this.displayDevices = await this.loadDisplayDevices(), this.newDashboard = Zu(this.language), this.newDashboardLayout = void 0, this.newDashboardDeviceId = "", this.newDashboardOpen = !0, this.chooseNewDashboardSource(this.displayDevices.length ? "device" : "preset");
	}
	async loadDisplayDevices() {
		if (!this.hass) return [];
		try {
			return await Hf(this.hass);
		} catch {
			return [];
		}
	}
	chooseNewDashboardSource(e) {
		this.newDashboardSource = e, e === "device" && this.useDevice(this.newDashboardDeviceId || this.displayDevices[0]?.id), e === "preset" && this.useProfile(this.newDashboard.display.profileId ?? "");
	}
	useDevice(e) {
		let t = this.displayDevices.find((t) => t.id === e);
		t && (this.newDashboardDeviceId = t.id, this.newDashboard = ed(this.newDashboard, t));
	}
	useProfile(e) {
		let t = pd.find((t) => t.id === e) ?? pd[0];
		this.newDashboard = td(this.newDashboard, t);
	}
	async createDashboard() {
		if (!(!this.hass || this.saving)) {
			this.saving = !0, this.error = "";
			try {
<<<<<<< HEAD
				let e = await Pf(this.hass, $p(this.newDashboard));
=======
				let e = await Pf(this.hass, Jp(this.newDashboard));
>>>>>>> origin/studio_v2
				this.dashboards = [...this.dashboards, e], this.current = structuredClone(e), this.clearSelection(), this.dirty = !1, this.newDashboardOpen = !1, this.show("design"), this.basicStep = "layout", this.clearHistory();
			} catch (e) {
				this.error = U(e, i.app.createFailed);
				return;
			} finally {
				this.saving = !1;
			}
			await this.composePreview(), await this.updateComplete, this.showWholeCanvas();
		}
	}
	async saveDashboard() {
		if (this.current) {
			if (this.saving) {
				this.saveAgain = !0;
				return;
			}
			this.saveAgain = !1, this.error = "", await this.storeChanges(this.current.updatedAt), this.saveAgain && this.dirty && !this.conflict && await this.saveDashboard();
		}
	}
	async storeChanges(e) {
		let { hass: t, current: n } = this;
		if (!(!t || !n)) {
			this.saving = !0;
			try {
				let r = await Ff(t, {
					...n,
					updatedAt: e
				});
<<<<<<< HEAD
				this.renewOpenDraft(r), this.showLists(gm(this.lists, r)), this.takeSaved(n, r), this.closeConflict();
=======
				this.renewOpenDraft(r), this.showLists(dm(this.lists, r)), this.takeSaved(n, r), this.closeConflict();
>>>>>>> origin/studio_v2
			} catch (e) {
				await this.failToStore(t, n.id, e);
			} finally {
				this.saving = !1;
			}
		}
	}
	renewOpenDraft(e) {
		let t = this.dashboards.find(({ id: t }) => t === e.id), n = this.dashboardDraft;
<<<<<<< HEAD
		!t || n?.id !== e.id || (this.dashboardDraft = bm(n, t, e));
=======
		!t || n?.id !== e.id || (this.dashboardDraft = hm(n, t, e));
>>>>>>> origin/studio_v2
	}
	takeSaved(e, t) {
		let { current: n } = this;
		if (n?.id === t.id) {
			if (n === e) {
				this.current = structuredClone(t), this.dirty = !1;
				return;
			}
<<<<<<< HEAD
			this.current = vm(n, t);
=======
			this.current = pm(n, t);
>>>>>>> origin/studio_v2
		}
	}
	async failToStore(e, t, n) {
		let r = this.conflict !== void 0, a = n;
		try {
<<<<<<< HEAD
			let a = await pm(e, t, n);
=======
			let a = await cm(e, t, n);
>>>>>>> origin/studio_v2
			if (a) {
				let e = r && a.kind !== "deleted";
				this.conflict = a, this.conflictError = e ? i.conflict.changedAgain : "";
				return;
			}
		} catch (e) {
			a = e;
		}
		let o = U(a, i.app.saveFailed);
		r ? this.conflictError = o : this.error = o;
	}
	get lists() {
		let { dashboards: e, brokenDashboards: t } = this;
		return {
			dashboards: e,
			brokenDashboards: t
		};
	}
	showLists({ dashboards: e, brokenDashboards: t }) {
		this.dashboards = e, this.brokenDashboards = t;
	}
	closeConflict() {
		this.conflict = void 0, this.conflictError = "";
	}
	onConflictChoose(e) {
		let { conflict: t } = this, { choice: n } = e.detail;
		if (!(!t || this.saving)) {
			if (n === "copy") {
				this.saveAsCopy(t);
				return;
			}
			t.kind !== "deleted" && (n === "overwrite" ? this.storeChanges(t.dashboard.updatedAt) : t.kind === "newer" && this.openNewer(t.dashboard));
		}
	}
	openNewer(e) {
<<<<<<< HEAD
		this.closeConflict(), this.showLists(gm(this.lists, e)), this.loadDashboard(e), this.view !== "code" && this.show("design");
=======
		this.closeConflict(), this.showLists(dm(this.lists, e)), this.loadDashboard(e), this.view !== "code" && this.show("design");
>>>>>>> origin/studio_v2
	}
	async saveAsCopy(e) {
		let { hass: t, current: n } = this;
		if (!t || !n) return;
<<<<<<< HEAD
		let r = _m(this.lists, n.id, e), a = ld(n, [...r.dashboards, ...r.brokenDashboards], this.language);
		this.saving = !0, this.conflictError = "";
		try {
			let e = await Pf(t, ud(n, a));
			this.showLists(gm(r, e)), this.current = structuredClone(e), this.dirty = !1, this.clearHistory(), this.closeConflict(), this.showNotice(i.conflict.savedAsCopy(e.name));
=======
		let r = fm(this.lists, n.id, e), a = ld(n, [...r.dashboards, ...r.brokenDashboards], this.language);
		this.saving = !0, this.conflictError = "";
		try {
			let e = await Pf(t, ud(n, a));
			this.showLists(dm(r, e)), this.current = structuredClone(e), this.dirty = !1, this.clearHistory(), this.closeConflict(), this.showNotice(i.conflict.savedAsCopy(e.name));
>>>>>>> origin/studio_v2
		} catch (e) {
			this.conflictError = U(e, i.app.saveFailed);
		} finally {
			this.saving = !1;
		}
	}
	async exportDashboard(e) {
		if (!(!this.hass || !this.current)) {
			this.error = "";
			try {
				let t = await Wf(this.hass, this.current);
				this.download(this.current.name, t, e.detail.format);
			} catch (e) {
				this.error = U(e, i.app.exportFailed);
			}
		}
	}
	download(e, t, n) {
		let { text: r, type: i } = Sf(t, n);
		Bd(xf(e, n), r, i);
	}
	failInGallery(e, t, n) {
		let r = of(t) === "not_found" ? i.app.dashboardChanged : U(t, n);
		this.galleryFailure = {
			dashboardId: e,
			message: r
		};
	}
	clearErrors() {
		this.error = "", this.galleryFailure = void 0;
	}
	async exportBroken(e) {
		if (!this.hass) return;
		let { id: t, name: n } = e.detail.dashboard;
		this.clearErrors();
		try {
			let e = await Gf(this.hass, t);
			this.download(n, e, "json");
		} catch (e) {
			this.failInGallery(t, e, i.app.exportFailed);
		}
	}
	async importNewDashboard() {
		if (!this.hass || this.saving) return;
		let e = this.importRound, t = await Vd(gf);
		if (!(!t || this.saving || e !== this.importRound)) {
			this.importRound += 1, this.saving = !0, this.clearErrors();
			try {
<<<<<<< HEAD
				let e = await kf(t), { design: n, report: r, entities: i } = await qf(this.hass, e);
				dm(r) || om(i) ? this.importing = {
=======
				let e = await kf(t), { design: n, report: r, entities: i } = await Wf(this.hass, e);
				om(r) || tm(i) ? this.importing = {
>>>>>>> origin/studio_v2
					into: "new",
					file: e,
					report: r,
					entities: i
				} : await this.createImported(this.hass, n);
			} catch (e) {
				this.galleryFailure = { message: Af(e) };
			} finally {
				this.saving = !1;
			}
		}
	}
	async createImported(e, t) {
		let n = await Pf(e, dd(t, this.dashboards, this.language));
		this.dashboards = [...this.dashboards, n], this.openDashboard(n);
	}
	async confirmNewImport(e, t) {
		if (!(!this.hass || this.saving)) {
			this.saving = !0;
			try {
				let { design: n } = await qf(this.hass, e, t);
				await this.createImported(this.hass, n);
			} catch (e) {
				this.galleryFailure = { message: Af(e) };
			} finally {
				this.importing = void 0, this.saving = !1;
			}
		}
	}
	async chooseImport() {
		let e = this.current;
		if (!this.hass || !e) return;
		let t = await Vd(gf), { current: n } = this;
		if (!(!t || !n || !this.isBeingEdited(e.id))) {
			this.clearErrors();
			try {
				let r = await kf(t), i = await Kf(this.hass, r, n);
				if (!this.isBeingEdited(e.id)) return;
				this.importing = {
					into: "open",
					file: r,
					plan: i
				};
			} catch (e) {
				this.error = Af(e);
			}
		}
	}
	isBeingEdited(e) {
		return (this.view === "design" || this.view === "code") && this.current?.id === e;
	}
	cancelImport() {
		this.importing?.into === "new" && this.saving || (this.importing = void 0);
	}
	onImportConfirm(e) {
		let { importing: t } = this, { choices: n } = e.detail;
		t?.into === "new" && this.confirmNewImport(t.file, n), t?.into === "open" && this.replaceContent(t, n);
	}
	async replaceContent(e, t) {
		let { hass: n, current: r } = this;
		if (!n || !r) return;
		let a = () => this.importing === e && this.isBeingEdited(r.id);
		try {
			let { content: o } = await Kf(n, e.file, r, t);
			if (!a()) return;
			this.mutate((e) => Object.assign(e, o)), this.forgetReplacedItems(), this.showNotice(i.app.imported(o.items.length));
		} catch (e) {
			if (!a()) return;
			this.error = Af(e);
		}
		this.importing = void 0;
	}
	async sendToDevice() {
		if (!(!this.hass || !this.current)) {
			this.sending = !0, this.error = "";
			try {
				await Uf(this.hass, this.current), this.showNotice(i.app.sentToDevice);
			} catch (e) {
				this.error = U(e, i.app.sendFailed);
			} finally {
				this.sending = !1;
			}
		}
	}
	openDashboard(e) {
		let { current: t } = this;
		if (t?.id === e.id && (this.dirty || t.updatedAt === e.updatedAt)) {
			this.show("design"), this.preview || this.composePreview();
			return;
		}
		this.dirty && !window.confirm(i.app.discardChanges) || (this.show("design"), this.loadDashboard(e));
	}
	loadDashboard(e) {
<<<<<<< HEAD
		this.current = structuredClone(e), this.clearSelection(), this.selectedRegionId = "", this.basicStep = kp(e).length > 0 ? "widgets" : "layout", this.dirty = !1, this.clearHistory(), this.composePreview().then(() => this.showWholeCanvas());
=======
		this.current = structuredClone(e), this.forgetReplacedItems(), this.basicStep = wp(e).length > 0 ? "widgets" : "layout", this.dirty = !1, this.clearHistory(), this.composePreview().then(() => this.showWholeCanvas());
	}
	forgetReplacedItems() {
		this.pendingLayout = void 0, this.pendingDeleteIds = [], this.clearSelection();
>>>>>>> origin/studio_v2
	}
	openAction(e, t) {
		this.clearErrors(), this.dashboardDraft = structuredClone(e), this.dashboardDialog = t;
	}
	askDelete({ id: e, name: t }) {
		this.clearErrors(), this.deleting = {
			id: e,
			name: t
		}, this.dashboardDialog = "delete";
	}
	openVersions({ id: e }) {
		this.clearErrors(), this.versionsNotice = "", this.versionsError = "", this.versionsOf = e;
	}
	closeVersions() {
		this.versionsOf = "";
	}
	get versionsDashboard() {
		return [...this.dashboards, ...this.brokenDashboards].find(({ id: e }) => e === this.versionsOf);
	}
	async restoreVersion(e) {
		let { hass: t, versionsDashboard: n } = this;
		if (!t || !n || this.saving) return;
		let r = this.current?.id === n.id;
		if (!(r && this.dirty && !window.confirm(i.versions.discardChanges))) {
			this.saving = !0, this.versionsNotice = "", this.versionsError = "";
			try {
				let a = await zf(t, n, e.updatedAt);
				this.showLists(gm(this.lists, a)), r && this.loadDashboard(a), this.versionsNotice = i.versions.restored(Nd(e, this.language));
			} catch (e) {
				await this.failToRestore(t, n.id, e);
			} finally {
				this.saving = !1;
			}
		}
	}
	async failToRestore(e, t, n) {
		let r = n;
		try {
			let r = await pm(e, t, n);
			if (r?.kind === "deleted") {
				this.closeVersions(), this.failInGallery(t, void 0, i.app.dashboardChanged);
				return;
			}
			if (r) {
				this.showLists(_m(this.lists, t, r)), this.versionsError = i.versions.changedMeanwhile;
				return;
			}
		} catch (e) {
			r = e;
		}
		this.versionsError = U(r, i.versions.restoreFailed);
	}
	closeAction() {
		this.dashboardDialog = void 0, this.dashboardDraft = void 0, this.deleting = void 0;
	}
	async updateFromGallery(e, t) {
		let { hass: n } = this;
		if (!n || this.saving) return;
		let r = this.dashboards.find(({ id: t }) => t === e.id);
		this.saving = !0, this.clearErrors();
		try {
			let t = await Ff(n, e);
<<<<<<< HEAD
			return this.showLists(gm(this.lists, t)), this.takeSettings(r ?? t, t), t;
=======
			return this.showLists(dm(this.lists, t)), this.takeSettings(r ?? t, t), t;
>>>>>>> origin/studio_v2
		} catch (r) {
			await this.failToUpdate(n, e, r, t);
			return;
		} finally {
			this.saving = !1;
		}
	}
	takeSettings(e, t) {
		let { current: n } = this;
		if (n?.id !== t.id) return;
		let r = n.updatedAt === e.updatedAt;
<<<<<<< HEAD
		this.preview = void 0, r && this.history.update((n) => ym(n, e, t)), this.dirty ? r && (this.current = ym(n, e, t)) : (this.current = structuredClone(t), r || this.clearHistory(), this.keepExistingSelection(t));
=======
		this.preview = void 0, r && this.history.update((n) => mm(n, e, t)), this.dirty ? r && (this.current = mm(n, e, t)) : (this.current = structuredClone(t), r || this.clearHistory(), this.keepExistingSelection(t));
>>>>>>> origin/studio_v2
	}
	async failToUpdate(e, t, n, r) {
		let a;
		try {
<<<<<<< HEAD
			a = await pm(e, t.id, n);
=======
			a = await cm(e, t.id, n);
>>>>>>> origin/studio_v2
		} catch (e) {
			this.failInGallery(t.id, e, r);
			return;
		}
		if (!a) {
			this.failInGallery(t.id, n, r);
			return;
		}
		if (a.kind === "deleted") {
			this.failInGallery(t.id, void 0, i.app.dashboardChanged);
			return;
		}
<<<<<<< HEAD
		if (this.showLists(_m(this.lists, t.id, a)), a.kind === "broken") {
=======
		if (this.showLists(fm(this.lists, t.id, a)), a.kind === "broken") {
>>>>>>> origin/studio_v2
			this.closeAction(), this.failInGallery(t.id, void 0, i.app.newerIsBroken);
			return;
		}
		this.renewDraft(t, a.dashboard), this.failInGallery(t.id, void 0, i.app.newerLoaded);
	}
	renewDraft(e, t) {
		if (this.dashboardDraft?.id !== e.id) return;
		let n = this.dashboardDialog === "rename";
		this.dashboardDraft = {
			...structuredClone(t),
			name: n ? e.name : t.name
		};
	}
	async saveRename() {
		if (this.dashboardDialog !== "rename" || !this.dashboardDraft || this.saving) return;
		let e = structuredClone(this.dashboardDraft);
		if (e.name = e.name.trim(), !e.name) {
			this.failInGallery(e.id, void 0, i.app.renameEmpty);
			return;
		}
		if (this.dashboards.find((t) => t.id === e.id)?.name === e.name) {
			this.closeAction();
			return;
		}
		await this.updateFromGallery(e, i.app.renameFailed) && this.closeAction();
	}
	async duplicateDashboard(e) {
		if (!this.hass || this.saving) return;
		this.saving = !0, this.clearErrors();
		let t = cd(e, this.dashboards, this.language);
		try {
			let n = await Pf(this.hass, ud(e, t));
			this.dashboards = [...this.dashboards, n];
		} catch (t) {
			this.failInGallery(e.id, t, i.app.duplicateFailed);
		} finally {
			this.saving = !1;
		}
	}
	async saveSettings() {
		if (this.dashboardDialog !== "settings" || !this.dashboardDraft || !rd(this.dashboardDraft)) return;
		let e = structuredClone(this.dashboardDraft);
		e.name = e.name.trim(), await this.updateFromGallery(e, i.app.settingsFailed) && this.closeAction();
	}
	async confirmDeleteDashboard() {
		if (this.dashboardDialog !== "delete" || !this.deleting || !this.hass || this.saving) return;
		let e = this.deleting.id;
		this.saving = !0, this.clearErrors();
		try {
			await Bf(this.hass, e), this.dashboards = this.dashboards.filter((t) => t.id !== e), this.brokenDashboards = this.brokenDashboards.filter((t) => t.id !== e), this.current?.id === e && (this.current = void 0, this.clearSelection(), this.preview = void 0, this.dirty = !1, this.clearHistory()), this.closeAction();
		} catch (t) {
			this.failInGallery(e, t, i.app.deleteFailed);
		} finally {
			this.saving = !1;
		}
	}
	mutate(e, t = !0, n = !0) {
		if (!this.current) return;
		let r = structuredClone(this.current), i = structuredClone(this.current);
		e(i), JSON.stringify(i) !== JSON.stringify(r) && (n && this.recordHistory(r), this.current = i, this.dirty = !0, t && this.schedulePreview());
	}
	recordHistory(e) {
		this.history.record(e), this.syncHistory();
	}
	clearHistory() {
		this.history.clear(), this.syncHistory();
	}
	syncHistory() {
		this.undoCount = this.history.undoCount, this.redoCount = this.history.redoCount;
	}
	restore(e) {
<<<<<<< HEAD
		!e || !this.current || (this.current = vm(e, this.current), this.dirty = !0, this.keepExistingSelection(e), this.syncHistory(), this.schedulePreview());
=======
		!e || !this.current || (this.current = pm(e, this.current), this.dirty = !0, this.keepExistingSelection(e), this.syncHistory(), this.schedulePreview());
>>>>>>> origin/studio_v2
	}
	commandContext(e, t) {
		let n = this.current, r = t ?? (e ? [e] : this.selectedItems), i = r.map((e) => e.id), a = e ?? r.at(-1);
		return {
			canUndo: this.undoCount > 0,
			canRedo: this.redoCount > 0,
			item: a,
			targets: r,
			alignTo: this.alignTo,
			canGroup: n ? en(n, i) : !1,
			canUngroup: n && a ? tn(n, a.id) : !1,
			canEnter: a ? Et(a) : !1,
			entered: this.enteredGroupId !== "",
			canPaste: (this.clipboard?.items.length ?? 0) > 0,
			dirty: this.dirty,
			basic: this.isBasic
		};
	}
	get selectedItems() {
		let e = this.current?.items ?? [];
		return this.selection.flatMap((t) => D(e, t) ?? []);
	}
	get selectedItem() {
		return this.selectedItems.at(-1);
	}
	runCommand(e, t) {
		let n = Nu(e), r = this.commandContext(t);
		n.isEnabled(r) && n.run(r, this.commandActions);
	}
	onCommand(e) {
		let { id: t, itemId: n } = e.detail, r = n ? D(this.current?.items ?? [], n) : void 0;
		this.runCommand(t, r);
	}
	copy(e) {
		let t = this.current;
<<<<<<< HEAD
		t && (this.clipboard = vn(t, e), ay(this.clipboard));
=======
		t && (this.clipboard = vn(t, e), Zv(this.clipboard));
>>>>>>> origin/studio_v2
	}
	cut(e) {
		this.copy(e), this.mutate((t) => {
			for (let n of e) Hl(t, n);
		}), this.setSelection(this.selection.filter((t) => !e.includes(t)));
	}
	paste() {
		this.pasteWith(() => ({ delta: {
			x: 8,
			y: 8
		} }));
	}
	pasteHere() {
		let e = this.menu?.point, t = this.current;
		if (!e || !t) return;
		let n = Ht(t.items, e.x, e.y, [], this.enteredGroupId || void 0);
		this.pasteWith(() => ({ anchor: e }), n ? { parentId: n.id } : {});
	}
	pasteWith(e, t) {
<<<<<<< HEAD
		let n = this.current, r = this.clipboard ?? ry();
=======
		let n = this.current, r = this.clipboard ?? Yv();
>>>>>>> origin/studio_v2
		if (!n || !r) return;
		let i = [];
		this.mutate((n) => {
			let a = t ?? bn(n, this.selection);
			i = Cn(n, r, a, e());
		}), i.length > 0 && this.setSelection(i);
	}
	duplicate(e) {
		let t = [];
		this.mutate((n) => {
			t = wn(n, e);
		}), t.length > 0 && this.setSelection(t);
	}
	arrange(e, t) {
		this.mutate((n) => {
			t === "front" && Kt(n, e), t === "back" && qt(n, e), (t === "up" || t === "down") && Yt(n, e, t);
		});
	}
	get arrangeOptions() {
		return {
			target: this.alignTo,
			measure: (e) => this.preview?.itemBounds[e.id],
			movable: (e) => ws(e, this.primitives).position.length === 0
		};
	}
	applyArrangement(e) {
		e.length !== 0 && this.mutate((t) => hu(t, e));
	}
	align(e, t) {
		this.current && this.applyArrangement(fu(this.current, e, t, this.arrangeOptions));
	}
	distribute(e, t) {
		this.current && this.applyArrangement(mu(this.current, e, t, this.arrangeOptions));
	}
	onAlignTargetChange(e) {
		this.alignTo = e.detail.target;
	}
	nudge(e, t, n) {
		let r = this.current;
		if (!r) return;
<<<<<<< HEAD
		let { dx: i, dy: a } = cy(t, n ? r.display.snapSize : 1), o = Date.now() - this.lastNudgeAt > oy;
=======
		let { dx: i, dy: a } = ey(t, n ? r.display.snapSize : 1), o = Date.now() - this.lastNudgeAt > Qv;
>>>>>>> origin/studio_v2
		this.lastNudgeAt = Date.now(), this.mutate((t) => {
			Tn(t, e, i, a, mt(t), (e) => ws(e, this.primitives).position.length === 0);
		}, !0, o);
	}
	zoom(e) {
		if (e === "reset") {
			this.canvas?.resetView();
			return;
		}
		this.viewport = Ms(this.viewport, e === "in" ? 1 : -1);
	}
	closeMenu() {
		this.menu = void 0;
	}
	menuLayout(e) {
		return e === "empty" ? Hu : e === "tree" ? Vu : Bu;
	}
	onContextMenu(e) {
		let { source: t, itemId: n, clientX: r, clientY: a, point: o } = e.detail, s = this.current;
		if (!s) return;
		n && !this.selection.includes(n) && this.selectItem(n), !n && t === "empty" && this.clearSelection();
		let c = n ? D(s.items, n) : void 0, l = c ? this.targetsForMenu(c) : [], u = this.commandContext(c, l), d = Uu(this.menuLayout(t), u, Rd());
		d.length !== 0 && (this.menu = {
			...this.menuPosition(r, a, d),
			label: c?.name ?? i.canvas.menuLabel,
			entries: d,
			itemId: n,
			point: o
		});
	}
	targetsForMenu(e) {
		return this.selection.includes(e.id) ? this.selectedItems : [e];
	}
	menuPosition(e, t, n) {
<<<<<<< HEAD
		let r = this.getBoundingClientRect(), i = n.length * ey + n.filter((e) => e.separatorBefore).length * ty + 16, a = e - r.left, o = t - r.top;
		return {
			x: a + $v + ny > r.width ? Math.max(ny, a - $v) : a,
			y: o + i + ny > r.height ? Math.max(ny, r.height - i - ny) : o
=======
		let r = this.getBoundingClientRect(), i = n.length * Kv + n.filter((e) => e.separatorBefore).length * qv + 16, a = e - r.left, o = t - r.top;
		return {
			x: a + Gv + Jv > r.width ? Math.max(Jv, a - Gv) : a,
			y: o + i + Jv > r.height ? Math.max(Jv, r.height - i - Jv) : o
>>>>>>> origin/studio_v2
		};
	}
	onMenuSelect(e) {
		let t = this.menu;
		if (this.closeMenu(), !t || !this.current) return;
		let n = t.itemId ? D(this.current.items, t.itemId) : void 0;
		if (!Mu(e.detail.id)) return;
		let r = Nu(e.detail.id), i = this.commandContext(n, n ? this.targetsForMenu(n) : []);
		r.isEnabled(i) && (this.menu = t, r.run(i, this.commandActions), this.menu = void 0);
	}
	renderMenu() {
		let e = this.menu;
		return e ? I`
      <div
        class="menu-scrim"
        @pointerdown=${this.closeMenu}
        @contextmenu=${this.dismissMenu}
      ></div>
      <div
        class="menu-layer"
        style=${H({
			left: `${e.x}px`,
			top: `${e.y}px`
		})}
      >
        <ods-context-menu
          .entries=${e.entries}
          .label=${e.label}
          @menu-select=${this.onMenuSelect}
        ></ods-context-menu>
      </div>
    ` : L;
	}
	dismissMenu(e) {
		e.preventDefault(), this.closeMenu();
	}
	renderShortcutsDialog() {
		return this.shortcutsOpen ? I`
      <ods-shortcuts-dialog
        @shortcuts-close=${() => {
			this.shortcutsOpen = !1;
		}}
      ></ods-shortcuts-dialog>
    ` : L;
	}
	schedulePreview() {
<<<<<<< HEAD
		this.previewTimer && window.clearTimeout(this.previewTimer), this.previewTimer = window.setTimeout(() => void this.composePreview(), ly);
=======
		this.previewTimer && window.clearTimeout(this.previewTimer), this.previewTimer = window.setTimeout(() => void this.composePreview(), ty);
>>>>>>> origin/studio_v2
	}
	refreshOnStateChange(e) {
		let t = this.preview?.dependencies;
		!t || !dc(t, e?.states, this.hass?.states) || (this.stateTimer && window.clearTimeout(this.stateTimer), this.stateTimer = window.setTimeout(() => void this.composePreview(), 500));
	}
	scheduleClockRefresh() {
		this.clockTimer && window.clearTimeout(this.clockTimer), this.preview?.dependencies.usesTime && (this.clockTimer = window.setTimeout(() => void this.composePreview(), cc));
	}
	async composePreview() {
		if (!this.hass || !this.current) return;
		this.error = "";
		let e = ++this.previewRequest, t = structuredClone(this.current);
		try {
			let n = await Vf(this.hass, t);
			e === this.previewRequest && (this.preview = {
				...n,
				composedFrom: t
			}, this.scheduleClockRefresh());
		} catch (e) {
			this.error = U(e, i.app.previewFailed);
		}
	}
	setEditorView(e) {
		this.show(e), e === "code" && !this.preview && this.composePreview();
	}
	selectItem(e) {
		if (!e) {
			this.clearSelection();
			return;
		}
		this.setSelection([e]);
	}
	clearSelection() {
		this.setSelection([]), this.selectedRegionId = "";
	}
	setSelection(e) {
		e.length === this.selection.length && e.every((e, t) => e === this.selection[t]) || (this.selection = e);
		let t = e.at(-1), n = this.current;
		this.enteredGroupId && t && n && (E(n.items, t) && this.isInsideEntered(n, t) || (this.enteredGroupId = ""));
	}
	keepExistingSelection(e) {
		let t = this.selection.filter((t) => D(e.items, t));
		t.length !== this.selection.length && (this.selection = t), e.mode === "basic" && this.keepSelectedRegion(e), this.enteredGroupId && !D(e.items, this.enteredGroupId) && (this.enteredGroupId = "");
	}
	isInsideEntered(e, t) {
		let n = this.enteredGroupId;
<<<<<<< HEAD
		return !n || [t, ...Zv(e, t)].includes(n) || Zv(e, n).includes(t);
=======
		return !n || [t, ...Uv(e, t)].includes(n) || Uv(e, n).includes(t);
>>>>>>> origin/studio_v2
	}
	showWholeCanvas() {
		this.canvas?.resetView(), requestAnimationFrame(() => this.canvas?.fitView());
	}
	createFromCatalog(e, t, n, r) {
		let [a, o] = e.split(":");
		if (!o) return;
		if (a === "container") return Qt(r, t, n);
		if (a === "widget") {
			let e = this.widgets.find((e) => e.id === o);
			return e ? Xl(e, t, n, r) : void 0;
		}
<<<<<<< HEAD
		if (o === sy && this.selectExistingGrid(r)) return;
=======
		if (o === $v && this.selectExistingGrid(r)) return;
>>>>>>> origin/studio_v2
		let s = Zl(this.primitives, o, t, n, r);
		return s || (this.error = i.app.unsupportedPrimitive(o)), s;
	}
	selectExistingGrid(e) {
<<<<<<< HEAD
		let t = O(e.items).find((e) => e.kind === "primitive" && e.primitive.type === sy);
=======
		let t = O(e.items).find((e) => e.kind === "primitive" && e.primitive.type === $v);
>>>>>>> origin/studio_v2
		return t ? (this.selectItem(t.id), !0) : !1;
	}
	addAt(e, t, n, r) {
		let i = this.current;
		if (!i) return;
		let a = this.createFromCatalog(e, t, n, i);
		a && (this.mutate((e) => on(e, a, r)), this.selectItem(a.id), this.composePreview());
	}
	addFromCatalog(e) {
		if (!this.current) return;
		if (this.isBasic) {
			this.addToRegion(e, this.selectedRegionId);
			return;
		}
		let { x: t, y: n } = Ql(this.current, this.snapEnabled);
		this.addAt(e, t, n);
	}
	dropFromCatalog(e, t, n) {
		let r = this.current, i = this.canvas?.displayPointAt(t, n);
		if (!r || !i) return;
		if (this.isBasic) {
			this.addToRegion(e, this.regionAtPoint(i));
			return;
		}
		let a = mt(r), o = b(ht(i.x, r, this.snapEnabled), a.x, a.x + a.width - 1), s = b(ht(i.y, r, this.snapEnabled), a.y, a.y + a.height - 1), c = Ht(r.items, o, s, [], this.enteredGroupId || void 0);
		this.addAt(e, o, s, c?.id);
	}
	get isBasic() {
		return this.current?.mode === "basic";
	}
	regionAtPoint(e) {
<<<<<<< HEAD
		return this.layoutFrames ? Dp(this.layoutFrames, e) ?? "" : "";
=======
		return this.layoutFrames ? Sp(this.layoutFrames, e) ?? "" : "";
>>>>>>> origin/studio_v2
	}
	async refreshLayoutFrames() {
		let e = this.current, t = e?.layout;
		if (!this.hass || !e || !t) {
			this.layoutFrames = void 0, this.layoutKey = "";
			return;
		}
		let { width: n, height: r, padding: a } = e.display, o = JSON.stringify([
			n,
			r,
			a,
			t
		]);
		if (o === this.layoutKey) return;
		this.layoutKey = o;
		let s = this.layoutRequest += 1;
		try {
			let n = await Mf(this.hass, e.display, t);
			s === this.layoutRequest && (this.layoutFrames = n);
		} catch (e) {
			this.error = U(e, i.app.previewFailed);
		}
	}
	addToRegion(e, t) {
		let n = this.current, r = n?.layout, [a, o] = e.split(":"), s = this.widgets.find((e) => e.id === o);
		if (!n || !r || a !== "widget" || !s) return;
<<<<<<< HEAD
		let c = Mp(n, r, t), l = this.layoutFrames?.regions.find((e) => e.id === c?.id);
		if (!c || !l) {
			this.showNotice(i.basic.noEmptyRegion);
			return;
		}
		this.mutate((e) => Np(e, s, c, l)), this.selectRegion(c.id), this.composePreview();
	}
	selectRegion(e) {
		let t = this.current && Ap(this.current, e);
=======
		let c = Dp(n, r, t);
		if (!c) {
			this.showNotice(i.basic.noEmptyRegion);
			return;
		}
		let l = this.layoutFrames?.regions.find((e) => e.id === c.id);
		this.mutate((e) => Op(e, s, c, l)), this.selectRegion(c.id), this.composePreview();
	}
	selectRegion(e) {
		let t = this.current && Tp(this.current, e);
>>>>>>> origin/studio_v2
		this.setSelection(t ? [t.id] : []), this.selectedRegionId = e;
	}
	onBasicStepChange(e) {
		this.basicStep = e.detail.step;
	}
	onRegionSelect(e) {
		this.selectRegion(e.detail.regionId);
	}
	changeLayout(e) {
		if (!this.current) return;
		let t = e.change(structuredClone(this.current));
		if (t.length > 0) {
			this.pendingLayout = {
				...e,
				leftOut: t
			};
			return;
		}
		this.applyLayoutChange(e);
	}
	applyLayoutChange({ change: e, selectAt: t }) {
		this.mutate(e);
		let n = this.current?.layout;
		!this.current || !n || (t ? this.selectRegion(cp(n, t)?.id ?? "") : this.keepExistingSelection(this.current), this.composePreview());
	}
	confirmLayoutChange() {
		let e = this.pendingLayout;
		this.pendingLayout = void 0, e && this.applyLayoutChange(e);
	}
	cancelLayoutChange() {
		this.pendingLayout = void 0;
	}
	keepSelectedRegion(e) {
		let t = wp(e).find((e) => e.id === this.selectedItemId)?.region ?? this.selectedRegionId, n = e.layout?.regions.some(({ id: e }) => e === t);
		this.selectRegion(n ? t : "");
	}
	onRegionsMerge(e) {
		let { rectangle: t } = e.detail;
<<<<<<< HEAD
		this.mutate((e) => Ip(e, t));
		let n = this.current?.layout, r = n && dp(n, t);
		this.selectRegion(r?.id ?? ""), this.composePreview();
	}
	onRegionSplit(e) {
		this.mutate((t) => Lp(t, e.detail.regionId)), this.selectRegion(e.detail.regionId);
=======
		this.changeLayout({
			change: (e) => jp(e, t),
			selectAt: t
		});
	}
	onRegionSplit(e) {
		this.mutate((t) => Mp(t, e.detail.regionId)), this.selectRegion(e.detail.regionId);
>>>>>>> origin/studio_v2
	}
	onGridChange(e) {
		let { columns: t, rows: n, gap: r } = e.detail;
		this.changeLayout({ change: (e) => {
			let i = e.layout;
<<<<<<< HEAD
			i && (r !== void 0 && Bp(e, r), Rp(e, {
=======
			return i ? (r !== void 0 && Fp(e, r), Np(e, {
>>>>>>> origin/studio_v2
				columns: t ?? i.columns,
				rows: n ?? i.rows
			})) : [];
		} });
	}
	onReadyMadePick(e) {
		let { layout: t } = e.detail, n = this.current?.layout;
<<<<<<< HEAD
		!n || Yp(n) === t || (this.mutate((e) => zp(e, t)), this.current && this.keepExistingSelection(this.current), this.composePreview());
=======
		!n || Wp(n) === t || this.changeLayout({ change: (e) => Pp(e, t) });
>>>>>>> origin/studio_v2
	}
	groupSelection(e) {
		let t;
		this.mutate((n) => {
			t = nn(n, e, (e) => this.preview?.itemBounds[e.id]);
		}), t && this.selectItem(t);
	}
	ungroup(e) {
		let t = [];
		this.mutate((n) => {
			t = rn(n, e);
		}), this.enteredGroupId === e && (this.enteredGroupId = ""), this.setSelection(t);
	}
	enterGroup(e) {
		this.enteredGroupId = e, this.setSelection([e]);
	}
	exitGroup() {
		let e = this.enteredGroupId;
		this.enteredGroupId = "", e && this.selectItem(e);
	}
	confirmDeleteItem() {
		let e = this.pendingDeleteIds;
		e.length !== 0 && (this.pendingDeleteIds = [], this.mutate((t) => {
			for (let n of e) Hl(t, n);
		}), this.setSelection(this.selection.filter((t) => !e.includes(t))));
	}
	onDashboardOpen(e) {
		this.saving || this.openDashboard(e.detail.dashboard);
	}
	onDashboardMenuAction(e) {
		let { dashboard: t, action: n } = e.detail;
		if (n === "duplicate") {
			this.duplicateDashboard(t);
			return;
		}
		if (n === "versions") {
			this.openVersions(t);
			return;
		}
		if (n === "delete") {
			this.askDelete(t);
			return;
		}
		this.openAction(t, n);
	}
	onBrokenVersions(e) {
		this.openVersions(e.detail.dashboard);
	}
	onVersionRestore(e) {
		this.restoreVersion(e.detail.version);
	}
	onBrokenDelete(e) {
		this.askDelete(e.detail.dashboard);
	}
	onRenameInput(e) {
		this.dashboardDraft &&= {
			...this.dashboardDraft,
			name: e.detail.name
		};
	}
	onSettingsChange(e) {
		this.dashboardDraft &&= nd(this.dashboardDraft, e.detail.value);
	}
	onNewDashboardChange(e) {
		this.newDashboard = nd(this.newDashboard, e.detail.value);
	}
	onNewDashboardMode(e) {
		let t = this.layoutLimits?.defaultGap ?? 8;
<<<<<<< HEAD
		this.newDashboardLayout = this.newDashboard.layout ?? this.newDashboardLayout, this.newDashboard = Op(this.newDashboard, e.detail.mode, t, this.newDashboardLayout);
	}
	onNewDashboardLayout(e) {
		let t = structuredClone(this.newDashboard);
		zp(t, e.detail.layout), this.newDashboard = t;
=======
		this.newDashboardLayout = this.newDashboard.layout ?? this.newDashboardLayout, this.newDashboard = Cp(this.newDashboard, e.detail.mode, t, this.newDashboardLayout);
	}
	onNewDashboardLayout(e) {
		let t = structuredClone(this.newDashboard);
		Pp(t, e.detail.layout), this.newDashboard = t;
>>>>>>> origin/studio_v2
	}
	onNewDashboardSource(e) {
		this.chooseNewDashboardSource(e.detail.source);
	}
	onNewDashboardDevice(e) {
		this.useDevice(e.detail.deviceId);
	}
	onNewDashboardProfile(e) {
		this.useProfile(e.detail.profileId);
	}
	closeNewDashboard() {
		this.newDashboardOpen = !1;
	}
	onRenameHandled() {
		this.renameRequestId = "";
	}
	show(e) {
		this.importing = void 0, this.view = e;
	}
	showGallery() {
		this.galleryFailure = void 0, this.show("dashboards");
	}
	openSettings() {
		this.show("settings");
	}
	onNameChange(e) {
		this.mutate((t) => {
			t.name = e.detail.name;
		}, !1);
	}
	onViewChange(e) {
		this.setEditorView(e.detail.view);
	}
	toggleReady() {
		this.mutate((e) => {
			e.status = e.status === "ready" ? "draft" : "ready";
		}, !1);
	}
	onItemSelect(e) {
		let { itemId: t, additive: n } = e.detail;
		if (!n || !t) {
			this.selectItem(t);
			return;
		}
		let r = this.selection.filter((e) => e !== t), i = r.length !== this.selection.length;
		this.setSelection(i ? r : [...this.selection, t]);
	}
	onSelectionChange(e) {
		this.setSelection(e.detail.itemIds);
	}
	onGroupEnter(e) {
		this.enterGroup(e.detail.groupId);
	}
	onItemRename(e) {
		let { itemId: t, name: n } = e.detail;
		this.mutate((e) => Wl(e, t, n));
	}
	cancelDeleteItem() {
		this.pendingDeleteIds = [];
	}
	onLibraryCollapse(e) {
		this.leftCollapsed = e.detail.collapsed;
	}
	onCatalogAdd(e) {
		this.addFromCatalog(e.detail.value);
	}
	onCatalogDrag(e) {
		this.draggingCatalog = e.detail.active;
	}
	onCatalogDrop(e) {
		let { value: t, clientX: n, clientY: r } = e.detail;
		this.dropFromCatalog(t, n, r);
	}
	onViewportChange(e) {
		this.viewport = e.detail;
	}
	onItemsTransform(e) {
		let { items: t } = e.detail;
		this.mutate((e) => {
			for (let n of t) Ut(e, n);
		}, !1, !1);
	}
	onGestureCancel(e) {
		if (!this.current) return;
		let { before: t } = e.detail;
<<<<<<< HEAD
		t.updatedAt !== this.current.updatedAt && (this.dirty = !0), this.current = vm(t, this.current), this.schedulePreview();
=======
		t.updatedAt !== this.current.updatedAt && (this.dirty = !0), this.current = pm(t, this.current), this.schedulePreview();
>>>>>>> origin/studio_v2
	}
	onItemTransformEnd(e) {
		let { before: t, drop: n } = e.detail;
		n && this.dropOnContainer(n.itemId, n.x, n.y), this.recordHistory(t), this.schedulePreview();
	}
	dropOnContainer(e, t, n) {
		let r = this.current;
		if (!r) return;
		let i = Ht(r.items, t, n, [e], this.enteredGroupId || void 0);
		i?.id !== E(r.items, e)?.parent?.id && this.mutate((t) => sn(t, e, i?.id), !1, !1);
	}
	toggleSnap() {
		this.snapEnabled = !this.snapEnabled;
	}
	onInspectorCollapse(e) {
		this.rightCollapsed = e.detail.collapsed;
	}
	onInspectorResize(e) {
		this.inspectorWidth = e.detail.width;
	}
	onLayersReorder(e) {
		let { itemId: t, targetId: n, edge: r } = e.detail;
		this.mutate((e) => Ul(e, t, n, r));
	}
	onItemNumberChange(e) {
		let { key: t, value: n } = e.detail;
		this.mutate((e) => Il(e, this.selectedItemId, t, n, this.primitives));
	}
	onExpressionChange(e) {
		let { key: t, template: n } = e.detail;
		this.mutate((e) => eu(e, this.selectedItemId, t, n));
	}
	onDisplayNumberChange(e) {
		let { key: t, value: n } = e.detail;
		this.mutate((e) => zl(e, t, n));
	}
	onDisplayBackgroundChange(e) {
		this.mutate((t) => Bl(t, e.detail.color));
	}
	onWidgetOptionsChange(e) {
		let t = this.selectedItem;
		if (t?.kind !== "widget") return;
		let n = this.widgets.find((e) => e.id === t.widget.type);
		if (!n) return;
		let r = rc(e.detail.value, n);
		this.mutate((e) => Gl(e, t.id, r));
	}
	onWidgetPicksChange(e) {
		let { sourceKey: t, picks: n } = e.detail;
		this.mutate((e) => Kl(e, this.selectedItemId, t, n));
	}
	async reloadWidgets() {
		if (this.hass) try {
			let e = await Nf(this.hass);
			this.widgets = e.widgets, this.widgetErrors = e.widgetErrors, this.dashboards = e.dashboards, this.brokenDashboards = e.brokenDashboards, this.showNotice(i.library.widgetsReloaded(e.widgets.length, e.widgetErrors.length)), this.composePreview();
		} catch (e) {
			this.error = U(e, i.library.reloadFailed);
		}
	}
	showNotice(e) {
		this.notice = e, this.noticeTimer && window.clearTimeout(this.noticeTimer), this.noticeTimer = window.setTimeout(() => {
			this.notice = "";
<<<<<<< HEAD
		}, uy);
=======
		}, ny);
>>>>>>> origin/studio_v2
	}
	onContainerBackgroundChange(e) {
		let t = gn(e.detail.value);
		this.mutate((e) => un(e, this.selectedItemId, t));
	}
	onAlignInParent(e) {
		let t = this.selectedItemId, n = this.preview?.itemBounds[t];
<<<<<<< HEAD
		this.mutate((r) => im(r, t, e.detail.place, n));
=======
		this.mutate((r) => $p(r, t, e.detail.place, n));
>>>>>>> origin/studio_v2
	}
	onPrimitiveFieldChange(e) {
		let { key: t, value: n } = e.detail, r = this.selectedItemId, i = this.preview?.itemBounds[r];
		this.mutate((e) => ql(e, r, t, n, i));
	}
	onPrimitiveFieldsReset(e) {
		let { values: t } = e.detail;
		this.mutate((e) => Jl(e, this.selectedItemId, t));
	}
	onPrimitiveChange(e) {
		let { value: t } = e.detail;
		this.mutate((e) => Yl(e, this.selectedItemId, t, this.primitives));
	}
	renderDeleteDialog() {
		let e = this.pendingDeleteIds.flatMap((e) => D(this.current?.items ?? [], e) ?? []), [t] = e;
		if (!t) return L;
		let n = e.some((e) => T(e) && e.children.length > 0), r = e.length === 1 ? i.app.deleteElementTitle(t.name) : i.app.deleteElementsTitle(e.length);
		return I`
      <ods-confirm-dialog
        eyebrow=${i.app.confirmRemoval}
        heading=${r}
        body=${n ? i.app.deleteContainerBody : i.app.deleteElementBody}
        confirmLabel=${i.app.deleteElement}
        @confirm-accept=${this.confirmDeleteItem}
        @confirm-cancel=${this.cancelDeleteItem}
      ></ods-confirm-dialog>
    `;
	}
	nameWithRegion(e, t) {
		let n = t.regions.findIndex(({ id: t }) => t === e.region);
		return `${e.name} (${i.basic.region(np(n))})`;
	}
	renderLayoutDialog() {
		let e = this.current?.layout;
		if (!this.pendingLayout || !e) return L;
		let { leftOut: t } = this.pendingLayout, n = i.basic;
		return I`
      <ods-confirm-dialog
        eyebrow=${i.app.confirmRemoval}
        heading=${n.leftOutTitle(t.length)}
        body=${n.leftOutBody(t.length)}
        confirmLabel=${n.changeLayout}
        .names=${t.map((t) => this.nameWithRegion(t, e))}
        @confirm-accept=${this.confirmLayoutChange}
        @confirm-cancel=${this.cancelLayoutChange}
      ></ods-confirm-dialog>
    `;
	}
	renderImportDialog() {
		let { importing: e, current: t } = this;
		if (!e) return L;
		if (e.into === "new" || !t) return I`
        <ods-import-dialog
          .hass=${this.hass}
          .report=${e.into === "new" ? e.report : void 0}
          .entities=${e.into === "new" ? e.entities : void 0}
          .busy=${this.saving}
          @import-confirm=${this.onImportConfirm}
          @import-cancel=${this.cancelImport}
        ></ods-import-dialog>
      `;
		let { colorsToMap: n, adjusted: r, report: i, entities: a } = e.plan, o = t.mode === "basic" || t.items.length > 0;
		return I`
      <ods-import-dialog
        .hass=${this.hass}
        .display=${t.display}
        .report=${i}
        .entities=${a}
        .colors=${n}
        .adjusted=${r}
        .replaces=${o ? t.mode : void 0}
        @import-confirm=${this.onImportConfirm}
        @import-cancel=${this.cancelImport}
      ></ods-import-dialog>
    `;
	}
	renderConflictDialog() {
		return this.conflict ? I`
      <ods-conflict-dialog
        .conflict=${this.conflict}
        .language=${this.language}
        .error=${this.conflictError}
        .busy=${this.saving}
        @conflict-choose=${this.onConflictChoose}
        @conflict-cancel=${this.closeConflict}
      ></ods-conflict-dialog>
    ` : L;
	}
	renderVersionsDialog() {
		let e = this.versionsDashboard;
		return e ? I`
      <ods-versions-dialog
        .hass=${this.hass}
        .dashboard=${e}
        .language=${this.language}
        .notice=${this.versionsNotice}
        .error=${this.versionsError}
        .busy=${this.saving}
        @version-restore=${this.onVersionRestore}
        @versions-close=${this.closeVersions}
      ></ods-versions-dialog>
    ` : L;
	}
	renderNewDashboardDialog() {
		return this.newDashboardOpen ? I`
      <ods-new-dashboard-dialog
        .hass=${this.hass}
<<<<<<< HEAD
        .dashboard=${$p(this.newDashboard)}
=======
        .dashboard=${Jp(this.newDashboard)}
>>>>>>> origin/studio_v2
        .devices=${this.displayDevices}
        .source=${this.newDashboardSource}
        .deviceId=${this.newDashboardDeviceId}
        .saving=${this.saving}
        @new-dashboard-change=${this.onNewDashboardChange}
        @new-dashboard-source=${this.onNewDashboardSource}
        @new-dashboard-mode=${this.onNewDashboardMode}
        @ready-made-pick=${this.onNewDashboardLayout}
        @new-dashboard-device=${this.onNewDashboardDevice}
        @new-dashboard-profile=${this.onNewDashboardProfile}
        @new-dashboard-close=${this.closeNewDashboard}
        @dashboard-create=${this.createDashboard}
      ></ods-new-dashboard-dialog>
    ` : L;
	}
	renderGallery() {
		return I`
      <ods-gallery
        .dashboards=${this.dashboards}
        .brokenDashboards=${this.brokenDashboards}
        .hass=${this.hass}
        .error=${this.error}
        .failure=${this.galleryFailure}
        .saving=${this.saving}
        .dialog=${this.dashboardDialog}
        .draft=${this.dashboardDraft}
        .deleting=${this.deleting}
        @dashboard-new=${this.openNewDashboard}
        @dashboard-new-from-file=${this.importNewDashboard}
        @settings-open=${this.openSettings}
        @dashboard-open=${this.onDashboardOpen}
        @dashboard-menu-action=${this.onDashboardMenuAction}
        @dashboard-rename-input=${this.onRenameInput}
        @dashboard-rename-commit=${this.saveRename}
        @dashboard-rename-cancel=${this.closeAction}
        @dashboard-settings-change=${this.onSettingsChange}
        @dashboard-settings-save=${this.saveSettings}
        @dashboard-delete-confirm=${this.confirmDeleteDashboard}
        @dashboard-dialog-close=${this.closeAction}
        @broken-dashboard-open=${this.clearErrors}
        @broken-dashboard-export=${this.exportBroken}
        @broken-dashboard-versions=${this.onBrokenVersions}
        @broken-dashboard-delete=${this.onBrokenDelete}
      ></ods-gallery>
      ${this.renderNewDashboardDialog()} ${this.renderImportDialog()}
      ${this.renderVersionsDialog()}
    `;
	}
	renderSettings() {
		return I`
      <ods-settings
        .hass=${this.hass}
        .dashboards=${this.dashboards}
        .widgets=${this.widgets}
        .widgetErrors=${this.widgetErrors}
        @settings-close=${this.showGallery}
        @widgets-reload=${this.reloadWidgets}
      ></ods-settings>
    `;
	}
	layoutStyle() {
		return H({
			"--toolbox-width": this.leftCollapsed ? "48px" : "255px",
			"--inspector-width": this.rightCollapsed ? "48px" : `${this.inspectorWidth}px`
		});
	}
	renderLibrary(e) {
		return I`
      <ods-library
        .widgets=${this.widgets}
        .widgetErrors=${this.widgetErrors}
        .primitives=${this.primitives}
        .collapsed=${this.leftCollapsed}
        .widgetsOnly=${e}
        @widgets-reload=${this.reloadWidgets}
        @library-collapse=${this.onLibraryCollapse}
        @catalog-add=${this.onCatalogAdd}
        @catalog-drag=${this.onCatalogDrag}
        @catalog-drop=${this.onCatalogDrop}
      ></ods-library>
    `;
	}
	renderCanvas(e) {
		return I`
      <ods-canvas
        .dashboard=${e}
        .preview=${this.preview}
        .widgets=${this.widgets}
        .primitives=${this.primitives}
        .selectedItemId=${this.selectedItemId}
        .selectedItemIds=${this.selection}
        .enteredGroupId=${this.enteredGroupId}
        .snapEnabled=${this.snapEnabled}
        .alignTo=${this.alignTo}
        .acceptingDrop=${this.draggingCatalog}
        .canUndo=${this.undoCount > 0}
        .canRedo=${this.redoCount > 0}
        .viewport=${this.viewport}
        .focusSource=${this.focusSource}
        .layoutFrames=${this.layoutFrames}
        .basicStep=${this.basicStep}
        .selectedRegionId=${this.selectedRegionId}
        @viewport-change=${this.onViewportChange}
        @items-transform=${this.onItemsTransform}
        @item-transform-end=${this.onItemTransformEnd}
        @gesture-cancel=${this.onGestureCancel}
        @primitive-field-change=${this.onPrimitiveFieldChange}
        @snap-toggle=${this.toggleSnap}
        @align-target-change=${this.onAlignTargetChange}
        @region-select=${this.onRegionSelect}
        @regions-merge=${this.onRegionsMerge}
        @region-split=${this.onRegionSplit}
      ></ods-canvas>
    `;
	}
	renderInspector(e) {
		return I`
      <ods-inspector
        .hass=${this.hass}
        .dashboard=${e}
        .widgets=${this.widgets}
        .primitives=${this.primitives}
        .preview=${this.preview}
        .selectedItemId=${this.selectedItemId}
        .selectedItemIds=${this.selection}
        .enteredGroupId=${this.enteredGroupId}
        .renameRequestId=${this.renameRequestId}
        .collapsed=${this.rightCollapsed}
        .width=${this.inspectorWidth}
        @inspector-collapse=${this.onInspectorCollapse}
        @inspector-resize=${this.onInspectorResize}
        @layers-reorder=${this.onLayersReorder}
        @item-number-change=${this.onItemNumberChange}
        @display-number-change=${this.onDisplayNumberChange}
        @display-background-change=${this.onDisplayBackgroundChange}
        @widget-options-change=${this.onWidgetOptionsChange}
        @widget-picks-change=${this.onWidgetPicksChange}
        @widgets-reload=${this.reloadWidgets}
        @primitive-change=${this.onPrimitiveChange}
        @primitive-field-change=${this.onPrimitiveFieldChange}
        @primitive-fields-reset=${this.onPrimitiveFieldsReset}
        @align-in-parent=${this.onAlignInParent}
        @container-background-change=${this.onContainerBackgroundChange}
        @expression-change=${this.onExpressionChange}
      ></ods-inspector>
    `;
	}
	renderDialogs() {
		return I`
      ${this.renderDeleteDialog()} ${this.renderImportDialog()}
      ${this.renderLayoutDialog()} ${this.renderMenu()}
      ${this.renderShortcutsDialog()}
    `;
	}
	renderDesign(e) {
		return I`
      <div
        class="layout"
        style=${this.layoutStyle()}
        @item-select=${this.onItemSelect}
        @selection-change=${this.onSelectionChange}
        @group-enter=${this.onGroupEnter}
        @item-rename=${this.onItemRename}
        @context-menu=${this.onContextMenu}
        @rename-handled=${this.onRenameHandled}
        @command=${this.onCommand}
      >
        ${this.renderLibrary(!1)} ${this.renderCanvas(e)}
        ${this.renderInspector(e)}
      </div>
      ${this.renderDialogs()}
    `;
	}
	renderBasicLeft(e) {
		return I`
      <div class="basic-left">
        <ods-basic-steps
          .step=${this.basicStep}
          @basic-step-change=${this.onBasicStepChange}
        ></ods-basic-steps>
        ${this.basicStep === "layout" ? I`
                <ods-layout-panel
                  .layout=${e.layout}
                  .limits=${this.layoutLimits}
                  .display=${e.display}
                  @ready-made-pick=${this.onReadyMadePick}
                  @grid-change=${this.onGridChange}
                  @display-number-change=${this.onDisplayNumberChange}
                ></ods-layout-panel>
              ` : this.renderLibrary(!0)}
      </div>
    `;
	}
	renderBasicDesign(e) {
		return I`
      <div
        class="layout basic"
        style=${this.layoutStyle()}
        @item-select=${this.onItemSelect}
        @selection-change=${this.onSelectionChange}
        @command=${this.onCommand}
      >
        ${this.renderBasicLeft(e)} ${this.renderCanvas(e)}
        ${this.renderInspector(e)}
      </div>
      ${this.renderDialogs()}
    `;
	}
	renderError() {
		return this.error ? I`
      <ha-alert alert-type="error">${this.error}</ha-alert>
    ` : L;
	}
	renderNotice() {
		return this.notice ? I`
      <ha-alert alert-type="success" class="notice">${this.notice}</ha-alert>
    ` : L;
	}
	renderEditorBody(e) {
		return e.mode === "basic" ? this.renderBasicDesign(e) : this.renderDesign(e);
	}
	renderEditor(e) {
		return I`
      <div class="shell">
        <ods-header
          .dashboard=${e}
          .view=${this.view}
          .dirty=${this.dirty}
          .saving=${this.saving}
          .sending=${this.sending}
          @show-dashboards=${this.showGallery}
          @dashboard-name-change=${this.onNameChange}
          @view-change=${this.onViewChange}
          @toggle-ready=${this.toggleReady}
          @dashboard-save=${this.saveDashboard}
          @send-to-device=${this.sendToDevice}
          @dashboard-export=${this.exportDashboard}
          @dashboard-import=${this.chooseImport}
          @help-open=${() => {
			this.shortcutsOpen = !0;
		}}
        ></ods-header>
        ${this.renderError()} ${this.renderNotice()}
        ${this.view === "code" ? I`
                <ods-code-view .preview=${this.preview}></ods-code-view>
              ` : this.renderEditorBody(e)}
      </div>
    `;
	}
	render() {
		return I`
      ${this.renderView()} ${this.renderConflictDialog()}
    `;
	}
	renderView() {
		if (this.loading) return I`
        <div class="dashboard-empty">
          <p>${i.app.loading}</p>
        </div>
      `;
		if (this.view === "settings") return this.renderSettings();
		let e = this.current;
		return this.view === "dashboards" || !e ? this.renderGallery() : this.renderEditor(e);
	}
};
<<<<<<< HEAD
J([B({ attribute: !1 })], $.prototype, "hass", void 0), J([V()], $.prototype, "dashboards", void 0), J([V()], $.prototype, "brokenDashboards", void 0), J([V()], $.prototype, "view", void 0), J([V()], $.prototype, "widgets", void 0), J([V()], $.prototype, "widgetErrors", void 0), J([V()], $.prototype, "notice", void 0), J([V()], $.prototype, "sending", void 0), J([V()], $.prototype, "importing", void 0), J([V()], $.prototype, "primitives", void 0), J([V()], $.prototype, "current", void 0), J([V()], $.prototype, "selection", void 0), J([V()], $.prototype, "enteredGroupId", void 0), J([V()], $.prototype, "menu", void 0), J([V()], $.prototype, "shortcutsOpen", void 0), J([V()], $.prototype, "renameRequestId", void 0), J([V()], $.prototype, "preview", void 0), J([V()], $.prototype, "loading", void 0), J([V()], $.prototype, "saving", void 0), J([V()], $.prototype, "dirty", void 0), J([V()], $.prototype, "conflict", void 0), J([V()], $.prototype, "conflictError", void 0), J([V()], $.prototype, "error", void 0), J([V()], $.prototype, "galleryFailure", void 0), J([V()], $.prototype, "draggingCatalog", void 0), J([V()], $.prototype, "undoCount", void 0), J([V()], $.prototype, "redoCount", void 0), J([V()], $.prototype, "pendingDeleteIds", void 0), J([V()], $.prototype, "leftCollapsed", void 0), J([V()], $.prototype, "rightCollapsed", void 0), J([V()], $.prototype, "inspectorWidth", void 0), J([V()], $.prototype, "snapEnabled", void 0), J([V()], $.prototype, "alignTo", void 0), J([V()], $.prototype, "viewport", void 0), J([V()], $.prototype, "newDashboardOpen", void 0), J([V()], $.prototype, "newDashboard", void 0), J([V()], $.prototype, "newDashboardSource", void 0), J([V()], $.prototype, "newDashboardDeviceId", void 0), J([V()], $.prototype, "displayDevices", void 0), J([V()], $.prototype, "dashboardDialog", void 0), J([V()], $.prototype, "dashboardDraft", void 0), J([V()], $.prototype, "deleting", void 0), J([V()], $.prototype, "versionsOf", void 0), J([V()], $.prototype, "versionsNotice", void 0), J([V()], $.prototype, "versionsError", void 0), J([V()], $.prototype, "layoutLimits", void 0), J([V()], $.prototype, "layoutFrames", void 0), J([V()], $.prototype, "basicStep", void 0), J([V()], $.prototype, "selectedRegionId", void 0), J([El("ods-canvas")], $.prototype, "canvas", void 0), $ = J([z("ods-app")], $);
=======
q([B({ attribute: !1 })], $.prototype, "hass", void 0), q([V()], $.prototype, "dashboards", void 0), q([V()], $.prototype, "brokenDashboards", void 0), q([V()], $.prototype, "view", void 0), q([V()], $.prototype, "widgets", void 0), q([V()], $.prototype, "widgetErrors", void 0), q([V()], $.prototype, "notice", void 0), q([V()], $.prototype, "sending", void 0), q([V()], $.prototype, "importing", void 0), q([V()], $.prototype, "primitives", void 0), q([V()], $.prototype, "current", void 0), q([V()], $.prototype, "selection", void 0), q([V()], $.prototype, "enteredGroupId", void 0), q([V()], $.prototype, "menu", void 0), q([V()], $.prototype, "shortcutsOpen", void 0), q([V()], $.prototype, "renameRequestId", void 0), q([V()], $.prototype, "preview", void 0), q([V()], $.prototype, "loading", void 0), q([V()], $.prototype, "saving", void 0), q([V()], $.prototype, "dirty", void 0), q([V()], $.prototype, "conflict", void 0), q([V()], $.prototype, "conflictError", void 0), q([V()], $.prototype, "error", void 0), q([V()], $.prototype, "galleryFailure", void 0), q([V()], $.prototype, "draggingCatalog", void 0), q([V()], $.prototype, "undoCount", void 0), q([V()], $.prototype, "redoCount", void 0), q([V()], $.prototype, "pendingDeleteIds", void 0), q([V()], $.prototype, "pendingLayout", void 0), q([V()], $.prototype, "leftCollapsed", void 0), q([V()], $.prototype, "rightCollapsed", void 0), q([V()], $.prototype, "inspectorWidth", void 0), q([V()], $.prototype, "snapEnabled", void 0), q([V()], $.prototype, "alignTo", void 0), q([V()], $.prototype, "viewport", void 0), q([V()], $.prototype, "newDashboardOpen", void 0), q([V()], $.prototype, "newDashboard", void 0), q([V()], $.prototype, "newDashboardSource", void 0), q([V()], $.prototype, "newDashboardDeviceId", void 0), q([V()], $.prototype, "displayDevices", void 0), q([V()], $.prototype, "dashboardDialog", void 0), q([V()], $.prototype, "dashboardDraft", void 0), q([V()], $.prototype, "deleting", void 0), q([V()], $.prototype, "layoutLimits", void 0), q([V()], $.prototype, "layoutFrames", void 0), q([V()], $.prototype, "basicStep", void 0), q([V()], $.prototype, "selectedRegionId", void 0), q([El("ods-canvas")], $.prototype, "canvas", void 0), $ = q([z("ods-app")], $);
>>>>>>> origin/studio_v2
//#endregion
export { $ as OdsApp };

import { App, IAppProps } from "./App";
import { IInputs, IOutputs } from "./generated/ManifestTypes";
import * as React from "react";
import * as ReactDOM from "react-dom";
import { OcrTextsOutputType } from "./components/utils";
import { setDocIntApiSettings } from "./components/ocr/documentIntelligence";
import { setOpenAiApiSettings } from "./components/ocr/openAi";
import { FileSender, getBase64Async } from "./components/fileSender";
import { FileReceiver } from "./components/fileReceiver";

export class DocumentScannerReactControl implements ComponentFramework.ReactControl<IInputs, IOutputs> {

	private notifyOutputChanged: () => void;
	private container: HTMLDivElement;

	private ocrTexts = "";
	private fileSender: FileSender;

	private fileReceiver: FileReceiver;
	private isStartScreen = false;

	/**
	 * Empty constructor.
	 */
	constructor() {
		// Empty
	}

	/**
	 * Used to initialize the control instance. Controls can kick off remote server calls and other initialization actions here.
	 * Data-set values are not initialized here, use updateView.
	 * @param context The entire property bag available to control via Context Object; It contains values as set up by the customizer mapped to property names defined in the manifest, as well as utility functions.
	 * @param notifyOutputChanged A callback method to alert the framework that the control has new outputs ready to be retrieved asynchronously.
	 * @param state A piece of data that persists in one session for a single user. Can be set at any point in a controls life cycle by calling 'setControlState' in the Mode interface.
	 */
	public init(
		context: ComponentFramework.Context<IInputs>,
		notifyOutputChanged: () => void,
		state: ComponentFramework.Dictionary,
		container: HTMLDivElement
	): void {
		this.notifyOutputChanged = notifyOutputChanged;
		this.container = container;
		this.fileSender = new FileSender(notifyOutputChanged);
		this.fileReceiver = new FileReceiver(notifyOutputChanged);
	}

	/**
	 * Called when any value in the property bag has changed. This includes field values, data-sets, global values such as container height and width, offline status, control metadata values such as label, visible, etc.
	 * @param context The entire property bag available to control via Context Object; It contains values as set up by the customizer mapped to names defined in the manifest, as well as utility functions
	 * @returns ReactElement root react element for the control
	 */
	public updateView(context: ComponentFramework.Context<IInputs>): React.ReactElement {

		setDocIntApiSettings(context.parameters.docIntApiKey.raw ?? "", context.parameters.docIntApiEndpoint.raw ?? "");
		setOpenAiApiSettings(
			context.parameters.openAiApiKey.raw ?? "",
			context.parameters.openAiApiEndpoint.raw ?? "",
			context.parameters.openAiDeploymentName.raw ?? ""
		);

		this.fileSender.handleReply(context.parameters.outputChunkReceived.raw ?? "");

		const isInputFileAttached = context.parameters.isInputFileAttached.raw === true;
		this.fileReceiver.handleChunk(context.parameters.inputFileChunk.raw ?? "");
		if (!isInputFileAttached) this.fileReceiver.clearFile();

		const props: IAppProps = {
			onConfirmTexts: (textData: OcrTextsOutputType, file?: Blob) => {
				return this.sendTextsAndFileAsync(textData, file);
			},
			isInputFileAttached: isInputFileAttached,
			inputFile: this.fileReceiver.file,
			onChangeStartScreen: this.handleChangeStartScreen,
		};
		return React.createElement(
			App, props
		);

	}

	private handleChangeStartScreen = (isStartScreen: boolean): void => {
		if (this.isStartScreen === isStartScreen) return;
		this.isStartScreen = isStartScreen;
		window.setTimeout(() => this.notifyOutputChanged(), 0);
	}

	private async sendTextsAndFileAsync(textData: OcrTextsOutputType, file?: Blob): Promise<void> {
		let base64 = "";
		try {
			if (file) base64 = await getBase64Async(file);
		} catch (error) {
			console.error("Unable to read the original file:", error);
		}

		// Set the texts together with the first chunk, so Power Apps never sees
		//  new texts with the previous file
		this.ocrTexts = JSON.stringify(textData);
		await this.fileSender.start(base64, file?.type === "application/pdf" ? "pdf" : "jpg");
	}

	/**
	 * It is called by the framework prior to a control receiving new data.
	 * @returns an object based on nomenclature defined in manifest, expecting object[s] for property marked as "bound" or "output"
	 */
	public getOutputs(): IOutputs {
		return {
			ocrTexts: this.ocrTexts,
			outputFileChunk: this.fileSender.fileChunk,
			outputFileInfo: this.fileSender.fileInfo,
			inputChunkReceived: this.fileReceiver.chunkReceived,
			isStartScreen: this.isStartScreen ? "yes" : "no",
		};
	}

	/**
	 * Called when the control is to be removed from the DOM tree. Controls should use this call for cleanup.
	 * i.e. cancelling any pending remote calls, removing listeners, etc.
	 */
	public destroy(): void {
		// Add code to cleanup control if necessary
		this.fileSender.stopWaiting();
	}
}

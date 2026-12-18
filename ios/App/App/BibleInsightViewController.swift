import Capacitor

class BibleInsightViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(BibleAudioPlugin())
    }
}

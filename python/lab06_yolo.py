"""
Lab 6: YOLOv11 Object Detection with Ultralytics.

  Part 1  Detect objects with the pre-trained YOLOv11n model (images, a video
          file or the webcam).
  Part 2  Prepare a custom dataset in YOLO format (images + one .txt label
          file per image: "class cx cy w h", normalized 0..1) and a data.yaml.
  Part 3  Train YOLOv11n on it and read the metrics (precision, recall, mAP50,
          mAP50-95).
  Part 4  Evaluate the trained model on new images or video.

Examples, from the project root:
  python python/lab06_yolo.py detect public/samples/street-quezon-city.jpg
  python python/lab06_yolo.py detect 0                      # webcam
  python python/lab06_yolo.py train path/to/data.yaml --epochs 50
  python python/lab06_yolo.py predict runs/detect/train/weights/best.pt path/to/new_images
  python python/lab06_yolo.py export runs/detect/train/weights/best.pt   # ONNX for the web workbench

A minimal data.yaml:
  path: path/to/dataset
  train: images/train
  val: images/val
  names: {0: class_a, 1: class_b}

Requires: pip install ultralytics (with a PyTorch build that matches your
NumPy; PyTorch 2.2 needs numpy<2). Google Colab with a GPU works well for
training.
"""
import argparse

from ultralytics import YOLO

parser = argparse.ArgumentParser()
sub = parser.add_subparsers(dest="cmd", required=True)
d = sub.add_parser("detect", help="pre-trained YOLOv11n on an image, video, folder or webcam index")
d.add_argument("source")
d.add_argument("--conf", type=float, default=0.25)
t = sub.add_parser("train", help="train YOLOv11n on a custom dataset")
t.add_argument("data")
t.add_argument("--epochs", type=int, default=50)
t.add_argument("--imgsz", type=int, default=640)
p = sub.add_parser("predict", help="run a trained model on new data")
p.add_argument("weights")
p.add_argument("source")
p.add_argument("--conf", type=float, default=0.25)
e = sub.add_parser("export", help="export trained weights to ONNX")
e.add_argument("weights")
args = parser.parse_args()

if args.cmd == "detect":
    model = YOLO("yolo11n.pt")  # downloads the COCO weights on first use
    source = int(args.source) if args.source.isdigit() else args.source
    for r in model.predict(source, conf=args.conf, save=True, stream=True, show=isinstance(source, int)):
        counts = {}
        for c in r.boxes.cls.tolist():
            counts[r.names[int(c)]] = counts.get(r.names[int(c)], 0) + 1
        print(f"{r.path}: {counts}  ({r.speed['inference']:.0f} ms)")

elif args.cmd == "train":
    model = YOLO("yolo11n.pt")  # start from the pre-trained weights (transfer learning)
    model.train(data=args.data, epochs=args.epochs, imgsz=args.imgsz)
    metrics = model.val()
    print(f"precision {metrics.box.mp:.3f}  recall {metrics.box.mr:.3f}  mAP50 {metrics.box.map50:.3f}  mAP50-95 {metrics.box.map:.3f}")

elif args.cmd == "predict":
    model = YOLO(args.weights)
    for r in model.predict(args.source, conf=args.conf, save=True, stream=True):
        print(r.path, [(r.names[int(c)], round(float(s), 2)) for c, s in zip(r.boxes.cls, r.boxes.conf)])

elif args.cmd == "export":
    print(YOLO(args.weights).export(format="onnx", imgsz=640, opset=17))

# Python lab programs

OpenCV and scikit-learn versions of the seven labs, as the lab sheets ask for. Each script uses the same sample photos and settings as the web workbench, prints its measurements and saves figures to `python/outputs/labNN/`. The saved `output.txt` in each folder is the console output from the run used in the report.

| Lab | Script | What it does |
| --- | --- | --- |
| 1 | `lab01_images.py` | Shape, data type, BGR channels, grayscale, pixel access, crop, resize, rotate |
| 2 | `lab02_edge_detection.py` | Sobel and Canny side by side; Canny thresholds and blur size |
| 3 | `lab03_histogram.py` | Global equalization, CLAHE, contrast stretching, color equalization |
| 4 | `lab04_feature_matching.py` | SURF, U-SURF, SIFT and ORB matching on a rotated, scaled pair |
| 5 | `lab05_eigenfaces.py` | LFW faces, PCA with whitening, Eigenfaces, RBF SVM, failure analysis |
| 6 | `lab06_yolo.py` | YOLOv11n detection; training, evaluating and exporting a custom model |
| 7 | `lab07_segmentation.py` | Otsu, adaptive, region growing, watershed, Canny contours, DeepLabV3 |

Run them from the project root, for example:

```bash
pip install -r python/requirements.txt
python python/lab02_edge_detection.py                 # uses the sample photo
python python/lab02_edge_detection.py my_photo.jpg    # or your own image
python python/lab04_feature_matching.py --angle 0     # U-SURF case: no rotation
python python/lab07_segmentation.py public/samples/pedestrians.jpg --light-objects --semantic
```

Notes:

- **SURF (Lab 4)** is patented and is not included in the standard pip builds of OpenCV, including `opencv-contrib-python`. The script detects this and runs SIFT and ORB only. The web workbench has its own SURF implementation, so the SURF results in the report come from there.
- **YOLO and DeepLabV3 (Labs 6 and 7)** need PyTorch. PyTorch 2.2 does not work with NumPy 2 (`RuntimeError: Numpy is not available`), so install `numpy<2` with it, or use a newer PyTorch. Google Colab with a GPU is the easiest place to train the custom YOLO model.

## Tools

- `tools/export_models.py` exports YOLOv11n and DeepLabV3 to ONNX for the workbench (`public/models/`).
- `tools/print_report.py` prints the site's `/report` page to an A4 PDF with headless Chrome, with page numbers in the contents (needs PyMuPDF).
- `tools/prepare_lfw.py` writes the LFW faces used by the Lab 5 workbench (`public/data/lfw/`) and a scikit-learn reference run.

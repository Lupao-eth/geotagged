from flask import Flask, render_template, request, jsonify, send_file
from PIL import Image, ImageDraw, ImageFont
from datetime import datetime, timedelta
import io
import os

app = Flask(__name__)
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024 


def parse_base_datetime(base_datetime_str, timestamp_format):
    """
    Parse the incoming datetime string using the provided format with fallbacks.
    Returns a datetime; defaults to now when parsing fails or input is empty.
    """
    base_datetime = None

    if base_datetime_str:
        
        try:
            base_datetime = datetime.strptime(base_datetime_str, timestamp_format)
        except Exception:
            base_datetime = None

      
        if base_datetime is None:
            datetime_formats = [
                '%Y-%m-%d %H:%M:%S',
                '%Y-%m-%d %H:%M',
                '%Y/%m/%d %H:%M:%S',
                '%Y/%m/%d %H:%M',
                '%d-%m-%Y %H:%M:%S',
                '%d/%m/%Y %H:%M:%S',
                '%m/%d/%Y %H:%M:%S',
                '%B %d, %Y %I:%M:%S %p',
                '%B %d, %Y %I:%M %p',
            ]

            for fmt in datetime_formats:
                try:
                    base_datetime = datetime.strptime(base_datetime_str, fmt)
                    break
                except Exception:
                    continue

   
        if base_datetime is None:
            try:
                time_part = datetime.strptime(base_datetime_str, '%H:%M:%S').time()
                base_datetime = datetime.combine(datetime.now().date(), time_part)
            except Exception:
                try:
                    time_part = datetime.strptime(base_datetime_str, '%H:%M').time()
                    base_datetime = datetime.combine(datetime.now().date(), time_part)
                except Exception:
                    pass

    if base_datetime is None:
        base_datetime = datetime.now()

    return base_datetime

def add_timestamp(image_data, timestamp_format, font_size, font_color, margin, location1, location2, date_time, coordinates):
    """Add 4 layers of text to image at bottom-right corner:
    1. Location name 1 (top)
    2. Location name 2
    3. Date and time
    4. Coordinates combined (e.g., "7.733324 125.390040") (bottom)
    """
    try:
  
        img = Image.open(io.BytesIO(image_data))

        if img.mode in ('RGBA', 'LA', 'P'):
            background = Image.new('RGB', img.size, (255, 255, 255))
            if img.mode == 'P':
                img = img.convert('RGBA')
            background.paste(img, mask=img.split()[-1] if img.mode in ('RGBA', 'LA') else None)
            img = background
        elif img.mode != 'RGB':
            img = img.convert('RGB')
        
        draw = ImageDraw.Draw(img)
        width, height = img.size
        

        text1 = location1 if location1 else ""

        text2 = location2 if location2 else ""

        text3 = date_time if date_time else datetime.now().strftime(timestamp_format)

        text4 = coordinates if coordinates else ""
        
      
        texts = [t for t in [text1, text2, text3, text4] if t]
        
        if not texts:
            texts = [text3] 
        
       
        font = None
        font_paths = [
            "C:/Windows/Fonts/cour.ttf", 
            "C:/Windows/Fonts/couri.ttf",  
            "/usr/share/fonts/truetype/liberation/LiberationMono-Regular.ttf",  # Linux alternative
            "/System/Library/Fonts/Courier New.ttf", 
            "cour.ttf",
            "couri.ttf",
        ]
        
        for font_path in font_paths:
            try:
                font = ImageFont.truetype(font_path, font_size)
                break
            except:
                continue
        
        if font is None:
    
            font = ImageFont.load_default()
        
 
        if font_color.startswith('#'):
            rgb = tuple(int(font_color[i:i+2], 16) for i in (1, 3, 5))
        else:
            rgb = tuple(int(x) for x in font_color.replace('rgb(', '').replace(')', '').split(','))
        
       
        line_height = font_size + 4 
        total_height = len(texts) * line_height
        
    
        y_start = height - total_height - margin
        y_start = max(margin, y_start)
        
 
        for i, text in enumerate(texts):
            bbox = draw.textbbox((0, 0), text, font=font)
            text_width = bbox[2] - bbox[0]
            
            x = width - text_width - margin
            x = max(margin, x)
            y = y_start + (i * line_height)
            
            draw.text((x, y), text, fill=rgb, font=font)

        output = io.BytesIO()
        img.save(output, format='JPEG', quality=95)
        output.seek(0)
        
        return output.getvalue()
    except Exception as e:
        raise Exception(f"Error processing image: {str(e)}")

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/process', methods=['POST'])
def process_images():
    try:
        if 'images[]' not in request.files:
            return jsonify({'error': 'No images uploaded'}), 400
        
        files = request.files.getlist('images[]')
        if not files or files[0].filename == '':
            return jsonify({'error': 'No images selected'}), 400
        
  
        timestamp_format = request.form.get('timestamp_format', '%Y-%m-%d %H:%M:%S')
        font_size = int(request.form.get('font_size', 24))
        font_color = request.form.get('font_color', '#FFFFFF')
        margin = int(request.form.get('margin', 10))
        location1 = request.form.get('location1', '').strip()
        location2 = request.form.get('location2', '').strip()
        coordinates = request.form.get('coordinates', '').strip()
        base_datetime_str = request.form.get('base_datetime', '').strip()
      
        base_datetime = parse_base_datetime(base_datetime_str, timestamp_format)
        
        processed_images = []
        

        for _, file in enumerate(files):
            if file and file.filename:
       
                image_data = file.read()
                
             
                current_datetime = base_datetime
                formatted_datetime = current_datetime.strftime(timestamp_format)
                
          
                processed_data = add_timestamp(image_data, timestamp_format, font_size, font_color, 
                                             margin, location1, location2, formatted_datetime, coordinates)
                
     
                import base64
                img_base64 = base64.b64encode(processed_data).decode('utf-8')
                
                processed_images.append({
                    'filename': file.filename,
                    'data': img_base64,
                    'mime_type': 'image/jpeg'
                })
        
        return jsonify({'images': processed_images})
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/increment-time', methods=['POST'])
def increment_time():
    """Increment the provided base datetime by one minute and return the formatted string."""
    try:
        payload = request.get_json(silent=True) or {}
        base_datetime_str = (payload.get('base_datetime') or '').strip()
        timestamp_format = payload.get('timestamp_format') or '%Y-%m-%d %H:%M:%S'

        base_datetime = parse_base_datetime(base_datetime_str, timestamp_format)
        incremented = base_datetime + timedelta(minutes=1)

        return jsonify({'base_datetime': incremented.strftime(timestamp_format)})
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/download/<filename>', methods=['GET'])
def download_image(filename):

    pass

if __name__ == '__main__':
    os.makedirs('templates', exist_ok=True)
    os.makedirs('static', exist_ok=True)
    app.run(debug=True, port=5000)

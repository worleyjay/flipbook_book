<?php

namespace Drupal\flipbook_book\Plugin\Field\FieldFormatter;

use Drupal\Core\Field\FieldItemListInterface;
use Drupal\file\Plugin\Field\FieldFormatter\FileFormatterBase;
use Drupal\flipbook_book\Viewer;

/**
 * Displays document file fields, including on media entities.
 *
 * @FieldFormatter(
 *   id = "flipbook_book_file_formatter",
 *   label = @Translation("Flipbook Book - File"),
 *   field_types = {"file"}
 * )
 */
class FileFlipbookFormatter extends FileFormatterBase {

  /**
   * {@inheritdoc}
   */
  public function viewElements(FieldItemListInterface $items, $langcode) {
    $elements = [];
    foreach ($this->getEntitiesToView($items, $langcode) as $delta => $file) {
      $elements[$delta] = Viewer::file($file);
    }
    return $elements;
  }

}
